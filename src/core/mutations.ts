import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/db/schema";
import { CUSTOM_COLORS, CUSTOM_ICONS, INCOME_SOURCES, RECURRENCES } from "@/lib/constants";
import { addMonthsToDate, diffDays, ISO_DATE, parseISO, daysInMonth, todayISO } from "@/lib/dates";
import { MAX_PAISE, splitEvenly } from "@/lib/money";
import type { Db, Q } from "./db";
import { runUndo, type UndoStep } from "./undo";

/**
 * Every write paisa makes, shared by the server (Postgres) and the phone (PGlite). Each mutation
 * validates its input with zod, runs against whichever database it is handed, and records how to undo
 * itself. The callers add the rest: the server checks the session and signs the undo steps into a token.
 */

const { settings, category, transaction: txn, income, goal, goalContribution, bill } = schema;

/* ───────────────────────────── validation ───────────────────────────── */

/** Amounts arrive in paise (integer minor units), exactly as stored. */
const paise = z.number().int().min(1, "Enter an amount").max(MAX_PAISE, "That amount is too large");
const paiseOrZero = z.number().int().min(0).max(MAX_PAISE, "That amount is too large");
const id = z.uuid();
const note = z.string().trim().max(120, "Keep the note under 120 characters").default("");
const isoDate = z
  .string()
  .regex(ISO_DATE, "Invalid date")
  .refine((s) => {
    const { y, m, d } = parseISO(s);
    return d <= daysInMonth(y, m);
  }, "Invalid date")
  .refine((s) => Math.abs(diffDays(todayISO(), s)) <= 3660, "Date must be within 10 years of today");

/* ───────────────────────────── plumbing ───────────────────────────── */

/** `undo` is a short-lived token for `undo()`; every write that changed something returns one. */
export type ActionResult<T = undefined> = { ok: true; data: T; undo?: string } | { ok: false; error: string };

/** Handed to each mutation: the database, the user it acts for, and a way to record how to reverse it. */
export type Ctx = { db: Db; userId: string; undo: (...steps: UndoStep[]) => void };

/** A failure whose message is safe to show the user as is. */
export class UserError extends Error {}

function mutation<S extends z.ZodType, T>(input: S, run: (ctx: Ctx, data: z.output<S>) => Promise<T>) {
  return { input, run };
}

function assertFound<T>(rows: T[], what = "item"): T {
  if (rows.length === 0) throw new UserError(`That ${what} was not found.`);
  return rows[0];
}

/* ───────────────────────────── spends ───────────────────────────── */

const spendInput = z.object({ amount: paise, categoryId: id, note, date: isoDate });

const addSpend = mutation(spendInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const [row] = await db
    .insert(txn)
    .values({ userId, categoryId: d.categoryId, amount: d.amount, note: d.note, occurredOn: d.date })
    .returning({ id: txn.id });
  ctx.undo({ op: "del", table: "txn", ids: [row.id] });
  return row.id;
});
/** One amount shared equally between categories: a spend in each, saved (and undone) together. */
const splitSpendInput = z
  .object({ amount: paise, categoryIds: z.array(id).min(2, "Pick at least two categories").max(50), note, date: isoDate })
  .refine((d) => new Set(d.categoryIds).size === d.categoryIds.length, { message: "Pick each category once" })
  .refine((d) => d.amount >= d.categoryIds.length, { message: "That amount is too small to split" });
const addSplitSpend = mutation(splitSpendInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const shares = splitEvenly(d.amount, d.categoryIds.length);
  const rows = await db
    .insert(txn)
    .values(d.categoryIds.map((categoryId, i) => ({ userId, categoryId, amount: shares[i], note: d.note, occurredOn: d.date })))
    .returning({ id: txn.id });
  ctx.undo({ op: "del", table: "txn", ids: rows.map((r) => r.id) });
});
const updateSpendInput = spendInput.extend({ id });
const updateSpend = mutation(updateSpendInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const prev = assertFound(
      await tx
        .select({ categoryId: txn.categoryId, amount: txn.amount, note: txn.note, occurredOn: txn.occurredOn })
        .from(txn)
        .where(and(eq(txn.id, d.id), eq(txn.userId, userId)))
        .for("update"),
      "transaction",
    );
    await tx
      .update(txn)
      .set({ categoryId: d.categoryId, amount: d.amount, note: d.note, occurredOn: d.date })
      .where(and(eq(txn.id, d.id), eq(txn.userId, userId)));
    ctx.undo({ op: "upd", table: "txn", id: d.id, set: prev });
  });
});
const deleteSpend = mutation(z.object({ id }), async (ctx, d) => {
  const { db, userId } = ctx;
  const row = assertFound(
    await db
      .delete(txn)
      .where(and(eq(txn.id, d.id), eq(txn.userId, userId)))
      .returning(),
    "transaction",
  );
  // Undo puts back the exact row, bill link included.
  ctx.undo({ op: "ins", table: "txn", rows: [row] });
  return { billId: row.billId };
});
/* ───────────────────────────── income ───────────────────────────── */

/** Repayment plan for a loan: `count` monthly instalments of `instalment`, the first due on `firstDue`. */
const loanInput = z.object({
  instalment: paise,
  count: z.number().int().min(1, "At least one instalment").max(60, "At most 60 instalments"),
  firstDue: isoDate,
  name: z.string().trim().max(80).default(""),
});
const incomeInput = z
  .object({ amount: paise, source: z.enum(INCOME_SOURCES), note, date: isoDate, loan: loanInput.optional() })
  .refine((d) => (d.source === "Loan") === Boolean(d.loan), { message: "Add the repayment details for this loan" })
  .refine((d) => !d.loan || d.loan.firstDue >= d.date, { message: "The first repayment can't be before the loan" });
const addIncome = mutation(incomeInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(income)
      .values({ userId, source: d.source, amount: d.amount, note: d.note, receivedOn: d.date })
      .returning({ id: income.id });
    ctx.undo({ op: "del", table: "income", ids: [row.id] });
    if (!d.loan) return;
    // One reminder series, one "Once" occurrence per instalment: they're paid in order like any series,
    // and nothing repeats after the last one.
    const { instalment, count, firstDue } = d.loan;
    const base = (d.loan.name || d.note || "Loan").slice(0, 60);
    const seriesId = crypto.randomUUID();
    const categoryId = await billsCategoryId(tx, userId);
    const bills = await tx
      .insert(bill)
      .values(
      Array.from({ length: count }, (_, i) => ({
        userId,
        seriesId,
        name: count === 1 ? `${base} repayment` : `${base} repayment ${i + 1}/${count}`,
        amount: instalment,
        dueOn: addMonthsToDate(firstDue, i),
        recurrence: "Once" as const,
        categoryId,
      })),
      )
      .returning({ id: bill.id });
    ctx.undo({ op: "del", table: "bill", ids: bills.map((b) => b.id) });
  });
});
const updateIncomeInput = z.object({ id, amount: paise, source: z.enum(INCOME_SOURCES), note, date: isoDate });
/**
 * Fixes an income entry: amount, source, note or date. A loan stays a loan (and nothing becomes one
 * here): its repayment reminders were set up when it was added.
 */
const updateIncome = mutation(updateIncomeInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const prev = assertFound(
      await tx
        .select({ amount: income.amount, source: income.source, note: income.note, receivedOn: income.receivedOn })
        .from(income)
        .where(and(eq(income.id, d.id), eq(income.userId, userId)))
        .for("update"),
      "income",
    );
    if ((prev.source === "Loan") !== (d.source === "Loan"))
      throw new UserError(
        prev.source === "Loan"
          ? "A loan can't change to another source. Delete it and add the income again."
          : "To add a loan, add it as new income so its repayments are set up.",
      );
    await tx
      .update(income)
      .set({ amount: d.amount, source: d.source, note: d.note, receivedOn: d.date })
      .where(and(eq(income.id, d.id), eq(income.userId, userId)));
    ctx.undo({ op: "upd", table: "income", id: d.id, set: prev });
  });
});
/** Removes one income entry. A loan's repayment reminders stay: they're separate, and may already be paid. */
const deleteIncome = mutation(z.object({ id }), async (ctx, d) => {
  const { db, userId } = ctx;
  const row = assertFound(
    await db
      .delete(income)
      .where(and(eq(income.id, d.id), eq(income.userId, userId)))
      .returning(),
    "income",
  );
  // Undo puts back the exact row (same id and timestamps).
  ctx.undo({ op: "ins", table: "income", rows: [row] });
  return { source: row.source };
});
/* ───────────────────────────── goals ───────────────────────────── */

const goalInput = z
  .object({
    name: z.string().trim().min(1, "Give the goal a name").max(80),
    target: paise,
    monthly: paise,
  })
  .refine((g) => g.monthly <= g.target, { message: "Monthly amount can't be more than the target" });
const createGoal = mutation(goalInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const [row] = await db
    .insert(goal)
    .values({ userId, name: d.name, target: d.target, monthly: d.monthly })
    .returning({ id: goal.id });
  ctx.undo({ op: "del", table: "goal", ids: [row.id] });
});
const contributeInput = z.object({ goalId: id, amount: paise, note, date: isoDate });
const contributeToGoal = mutation(contributeInput, async (ctx, d) => {
  const { db, userId } = ctx;
  return db.transaction(async (tx) => {
    // Lock the goal so two concurrent contributions can't overshoot the target.
    const g = assertFound(
      await tx
        .select({ target: goal.target, pausedAt: goal.pausedAt })
        .from(goal)
        .where(and(eq(goal.id, d.goalId), eq(goal.userId, userId), isNull(goal.deletedAt)))
        .for("update"),
      "goal",
    );
    if (g.pausedAt) throw new UserError("This goal is paused. Resume it to assign money.");
    const [{ assigned }] = await tx
      .select({ assigned: sql<number>`coalesce(sum(${goalContribution.amount}), 0)::bigint`.mapWith(Number) })
      .from(goalContribution)
      .where(eq(goalContribution.goalId, d.goalId));
    const remaining = g.target - assigned;
    if (remaining <= 0) throw new UserError("This goal is already fully funded.");
    const amount = Math.min(d.amount, remaining);
    const [row] = await tx
      .insert(goalContribution)
      .values({ userId, goalId: d.goalId, amount, note: d.note, contributedOn: d.date })
      .returning({ id: goalContribution.id });
    ctx.undo({ op: "del", table: "goalContribution", ids: [row.id] });
    return { applied: amount, capped: amount < d.amount };
  });
});
/** Pausing takes a goal out of safe-to-spend until resumed. */
const pauseInput = z.object({ goalId: id, paused: z.boolean() });
const setGoalPaused = mutation(pauseInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const prev = assertFound(
      await tx
        .select({ pausedAt: goal.pausedAt })
        .from(goal)
        .where(and(eq(goal.id, d.goalId), eq(goal.userId, userId), isNull(goal.deletedAt)))
        .for("update"),
      "goal",
    );
    await tx
      .update(goal)
      .set({ pausedAt: d.paused ? (prev.pausedAt ?? sql`now()`) : null })
      .where(and(eq(goal.id, d.goalId), eq(goal.userId, userId)));
    ctx.undo({ op: "upd", table: "goal", id: d.goalId, set: prev });
  });
});
/**
 * Deleting hides the goal everywhere but keeps the row and its contributions, so the reason stays
 * tied to what the goal was. The money assigned to it is no longer earmarked. Undo brings it back.
 */
const deleteGoalInput = z.object({
  goalId: id,
  reason: z.string().trim().max(200, "Keep the reason under 200 characters").optional(),
});
const deleteGoal = mutation(deleteGoalInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const prev = assertFound(
      await tx
        .select({ deletedAt: goal.deletedAt, deleteReason: goal.deleteReason })
        .from(goal)
        .where(and(eq(goal.id, d.goalId), eq(goal.userId, userId), isNull(goal.deletedAt)))
        .for("update"),
      "goal",
    );
    await tx
      .update(goal)
      .set({ deletedAt: sql`now()`, deleteReason: d.reason || null })
      .where(and(eq(goal.id, d.goalId), eq(goal.userId, userId)));
    ctx.undo({ op: "upd", table: "goal", id: d.goalId, set: prev });
  });
});
/* ───────────────────────────── bills ───────────────────────────── */

const billInput = z.object({
  name: z.string().trim().min(1, "What is the bill for?").max(80),
  amount: paise,
  dueOn: isoDate,
  recurrence: z.enum(RECURRENCES),
  categoryId: id.optional(),
});
const addBill = mutation(billInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const categoryId = d.categoryId ?? (await billsCategoryId(db, userId));
  const [row] = await db
    .insert(bill)
    .values({
      userId,
      name: d.name,
      amount: d.amount,
      dueOn: d.dueOn,
      recurrence: d.recurrence,
      categoryId,
    })
    .returning({ id: bill.id });
  ctx.undo({ op: "del", table: "bill", ids: [row.id] });
});
/** Reminders made without a category go under the user's "Bills" category. */
async function billsCategoryId(q: Q, userId: string): Promise<string> {
  const [c] = await q
    .select({ id: category.id })
    .from(category)
    .where(and(eq(category.userId, userId), sql`lower(${category.name}) = 'bills'`));
  if (!c) throw new UserError("Create a “Bills” category first.");
  return c.id;
}

const setBillPaid = mutation(z.object({ billId: id, paid: z.boolean() }), async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const b = assertFound(
      await tx
        .select()
        .from(bill)
        .where(and(eq(bill.id, d.billId), eq(bill.userId, userId)))
        .for("update"),
      "bill",
    );
    const nextDue = addMonthsToDate(b.dueOn, b.recurrence === "Yearly" ? 12 : 1);
    if (!d.paid) {
      const spends = await tx
        .delete(txn)
        .where(and(eq(txn.billId, b.id), eq(txn.userId, userId)))
        .returning();
      // Drop the next occurrence that paying created, as long as nothing has been paid against it.
      const next =
        b.recurrence === "Once"
          ? []
          : await tx
              .delete(bill)
              .where(
                and(
                  eq(bill.userId, userId),
                  eq(bill.seriesId, b.seriesId),
                  eq(bill.dueOn, nextDue),
                  sql`not exists (select 1 from "transaction" t where t.bill_id = ${bill.id})`,
                ),
              )
              .returning();
      // Undo puts both back exactly: the next occurrence, then the spend (same id, date and bill link).
      ctx.undo({ op: "ins", table: "bill", rows: next }, { op: "ins", table: "txn", rows: spends });
      return;
    }
    // Occurrences are paid in order: an earlier unpaid one has to be ticked first.
    const earlier = await tx
      .select({ id: bill.id })
      .from(bill)
      .where(
        and(
          eq(bill.userId, userId),
          eq(bill.seriesId, b.seriesId),
          sql`${bill.dueOn} < ${b.dueOn}`,
          sql`not exists (select 1 from "transaction" t where t.bill_id = ${bill.id})`,
        ),
      )
      .limit(1);
    if (earlier.length) throw new UserError(`Pay the earlier ${b.name} first.`);
    // Unique index on transaction.bill_id makes double-paying impossible.
    const spend = await tx
      .insert(txn)
      .values({ userId, categoryId: b.categoryId, amount: b.amount, note: b.name, occurredOn: todayISO(), billId: b.id })
      .onConflictDoNothing()
      .returning({ id: txn.id });
    let next: { id: string }[] = [];
    if (b.recurrence !== "Once") {
      next = await tx
        .insert(bill)
        .values({
          userId,
          seriesId: b.seriesId,
          name: b.name,
          amount: b.amount,
          recurrence: b.recurrence,
          categoryId: b.categoryId,
          dueOn: nextDue,
        })
        .onConflictDoNothing()
        .returning({ id: bill.id });
    }
    // Undo removes only what this call created (the spend, then the next occurrence).
    ctx.undo(
      { op: "del", table: "txn", ids: spend.map((r) => r.id) },
      { op: "del", table: "bill", ids: next.map((r) => r.id) },
    );
  });
});
const billEditInput = billInput.extend({ billId: id, categoryId: id });
/** Edits an unpaid occurrence; later occurrences copy it when they're created. */
const updateBill = mutation(billEditInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const b = assertFound(
      await tx.select().from(bill).where(and(eq(bill.id, d.billId), eq(bill.userId, userId))).for("update"),
      "reminder",
    );
    const [paid] = await tx.select({ id: txn.id }).from(txn).where(eq(txn.billId, b.id));
    if (paid) throw new UserError("Mark it unpaid before editing.");
    await tx
      .update(bill)
      .set({ name: d.name, amount: d.amount, dueOn: d.dueOn, recurrence: d.recurrence, categoryId: d.categoryId })
      .where(and(eq(bill.id, b.id), eq(bill.userId, userId)));
    ctx.undo({
      op: "upd",
      table: "bill",
      id: b.id,
      set: { name: b.name, amount: b.amount, dueOn: b.dueOn, recurrence: b.recurrence, categoryId: b.categoryId },
    });
  });
});
/** Stops a reminder: removes this and any later unpaid occurrences. Paid ones stay as history. */
const deleteBill = mutation(z.object({ billId: id }), async (ctx, d) => {
  const { db, userId } = ctx;
  return db.transaction(async (tx) => {
    const b = assertFound(
      await tx.select().from(bill).where(and(eq(bill.id, d.billId), eq(bill.userId, userId))).for("update"),
      "reminder",
    );
    const gone = await tx
      .delete(bill)
      .where(
        and(
          eq(bill.userId, userId),
          eq(bill.seriesId, b.seriesId),
          sql`${bill.dueOn} >= ${b.dueOn}`,
          sql`not exists (select 1 from "transaction" t where t.bill_id = ${bill.id})`,
        ),
      )
      .returning();
    if (!gone.length) throw new UserError("Paid reminders can't be deleted. Mark it unpaid first.");
    ctx.undo({ op: "ins", table: "bill", rows: gone });
    return gone.length;
  });
});
/* ───────────────────────────── budgets & categories ───────────────────────────── */

const budgetInput = z.object({ key: z.enum(["monthly", "daily", "hard"]), amount: paiseOrZero });
const updateBudget = mutation(budgetInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const col = ({ monthly: "monthlyBudget", daily: "dailyBudget", hard: "hardLimit" } as const)[d.key];
  await db.transaction(async (tx) => {
    const [prev] = await tx
      .select({ v: settings[col] })
      .from(settings)
      .where(eq(settings.userId, userId))
      .for("update");
    await tx
      .update(settings)
      .set({ [col]: d.amount })
      .where(eq(settings.userId, userId));
    if (prev) ctx.undo({ op: "settings", set: { [col]: prev.v } });
  });
});
const catBudgetInput = z.object({ categoryId: id, amount: paiseOrZero });
const updateCategoryBudget = mutation(catBudgetInput, async (ctx, d) => {
  const { db, userId } = ctx;
  await db.transaction(async (tx) => {
    const prev = assertFound(
      await tx
        .select({ budget: category.budget })
        .from(category)
        .where(and(eq(category.id, d.categoryId), eq(category.userId, userId)))
        .for("update"),
      "category",
    );
    await tx
      .update(category)
      .set({ budget: d.amount })
      .where(and(eq(category.id, d.categoryId), eq(category.userId, userId)));
    ctx.undo({ op: "upd", table: "category", id: d.categoryId, set: prev });
  });
});
const categoryInput = z.object({
  name: z.string().trim().min(1, "Name the category").max(40),
  icon: z.enum(CUSTOM_ICONS),
  color: z.enum(CUSTOM_COLORS),
});
const createCategory = mutation(categoryInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const [row] = await db
    .insert(category)
    .values({ userId, name: d.name, icon: d.icon, color: d.color, budget: 0 })
    .returning({ id: category.id });
  ctx.undo({ op: "del", table: "category", ids: [row.id] });
  return row.id;
});
/** "My balance is actually ₹X" — stores the difference as an adjustment. */
const balanceInput = z.object({ amount: z.number().int().min(-MAX_PAISE).max(MAX_PAISE) });
const setBalance = mutation(balanceInput, async (ctx, d) => {
  const { db, userId } = ctx;
  const today = todayISO();
  const [prev] = await db
    .select({ balanceAdjustment: settings.balanceAdjustment, balanceSetAt: settings.balanceSetAt })
    .from(settings)
    .where(eq(settings.userId, userId));
  if (prev) ctx.undo({ op: "settings", set: prev });
  await db
    .update(settings)
    .set({
      balanceAdjustment: sql`${d.amount}
        - coalesce((select sum(${income.amount}) from ${income} where ${income.userId} = ${userId} and ${income.receivedOn} <= ${today}), 0)
        + coalesce((select sum(${txn.amount}) from ${txn} where ${txn.userId} = ${userId} and ${txn.occurredOn} <= ${today}), 0)`,
      balanceSetAt: sql`now()`,
    })
    .where(eq(settings.userId, userId));
});

/* ───────────────────────────── registry ───────────────────────────── */

export const mutations = {
  addSpend,
  addSplitSpend,
  updateSpend,
  deleteSpend,
  addIncome,
  updateIncome,
  deleteIncome,
  createGoal,
  contributeToGoal,
  setGoalPaused,
  deleteGoal,
  addBill,
  setBillPaid,
  updateBill,
  deleteBill,
  updateBudget,
  updateCategoryBudget,
  createCategory,
  setBalance,
};

export type MutationName = keyof typeof mutations;
export type MutationInput<N extends MutationName> = z.input<(typeof mutations)[N]["input"]>;
export type MutationOutput<N extends MutationName> = Awaited<ReturnType<(typeof mutations)[N]["run"]>>;
export const MUTATION_NAMES = Object.keys(mutations) as MutationName[];

/** Turns an error into a message safe to show, or null when it's unexpected (the caller logs it). */
export function errorMessage(err: unknown): string | null {
  if (err instanceof UserError) return err.message;
  const code = (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;
  if (code === "23505") return "That already exists.";
  if (code === "23503") return "That item no longer exists. Refresh and try again.";
  return null;
}

export type MutationRun<T> = { ok: true; data: T; steps: UndoStep[] } | { ok: false; error: string };

/**
 * Validates `raw` and runs the named mutation for `userId`. Known failures come back as `{ ok: false }`;
 * anything unexpected is thrown for the caller to log.
 */
export async function runMutation<N extends MutationName>(
  db: Db,
  userId: string,
  name: N,
  raw: unknown,
): Promise<MutationRun<MutationOutput<N>>> {
  const m = mutations[name] as unknown as {
    input: z.ZodType;
    run: (ctx: Ctx, data: unknown) => Promise<MutationOutput<N>>;
  };
  const parsed = m.input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const steps: UndoStep[] = [];
  try {
    const data = await m.run({ db, userId, undo: (...s) => void steps.unshift(...s) }, parsed.data);
    return { ok: true, data, steps };
  } catch (err) {
    const msg = errorMessage(err);
    if (msg) return { ok: false, error: msg };
    throw err;
  }
}

/** Applies undo steps in one transaction. Throws UserError when something now depends on what would be removed. */
export async function applyUndo(db: Db, userId: string, steps: UndoStep[]) {
  try {
    await db.transaction((tx) => runUndo(tx, userId, steps));
  } catch (err) {
    const code = (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;
    // e.g. undoing a new category that a spend already uses.
    if (code === "23503") throw new UserError("Can't undo: something now depends on it.");
    throw err;
  }
}
