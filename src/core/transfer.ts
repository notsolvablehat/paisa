import { and, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/db/schema";
import type { Db } from "./db";
import { UserError } from "./mutations";

/**
 * Copies one user's data out of a database and into another: the account → the phone (import),
 * the phone → an account (upload), and backup files. Logins are never part of it.
 */

const { settings, category, bill, goal, goalContribution, transaction: txn, income } = schema;

type Row = Record<string, unknown>;

export type PaisaBackup = {
  format: "paisa-backup";
  version: 1;
  exportedAt: string;
  data: {
    settings: Row | null;
    categories: Row[];
    bills: Row[];
    goals: Row[];
    goalContributions: Row[];
    transactions: Row[];
    incomes: Row[];
  };
};

/** Drops the owner column; the importer sets its own. */
const strip = (row: Row) => {
  const rest = { ...row };
  delete rest.userId;
  return rest;
};

export async function exportData(db: Db, userId: string): Promise<PaisaBackup> {
  const [s, categories, bills, goals, contributions, transactions, incomes] = await Promise.all([
    db.select().from(settings).where(eq(settings.userId, userId)),
    db.select().from(category).where(eq(category.userId, userId)),
    db.select().from(bill).where(eq(bill.userId, userId)),
    db.select().from(goal).where(eq(goal.userId, userId)),
    db.select().from(goalContribution).where(eq(goalContribution.userId, userId)),
    db.select().from(txn).where(eq(txn.userId, userId)),
    db.select().from(income).where(eq(income.userId, userId)),
  ]);
  // JSON round-trip turns Dates into ISO strings, so the file is plain data.
  return JSON.parse(
    JSON.stringify({
      format: "paisa-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings: s[0] ? strip(s[0]) : null,
        categories: categories.map(strip),
        bills: bills.map(strip),
        goals: goals.map(strip),
        goalContributions: contributions.map(strip),
        transactions: transactions.map(strip),
        incomes: incomes.map(strip),
      },
    }),
  ) as PaisaBackup;
}

const rows = z.array(z.record(z.string(), z.unknown())).max(200_000);
const backupSchema = z.object({
  format: z.literal("paisa-backup"),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    settings: z.record(z.string(), z.unknown()).nullable(),
    categories: rows,
    bills: rows,
    goals: rows,
    goalContributions: rows,
    transactions: rows,
    incomes: rows,
  }),
});

/** Checks that a file or request body is a paisa backup. Throws UserError otherwise. */
export function parseBackup(raw: unknown): PaisaBackup {
  const r = backupSchema.safeParse(raw);
  if (!r.success) throw new UserError("That isn't a paisa backup file.");
  return r.data as PaisaBackup;
}

/** True when the user has nothing of their own yet (default categories and settings don't count). */
export async function hasOwnData(db: Db, userId: string): Promise<boolean> {
  const checks = await Promise.all([
    db.select({ id: txn.id }).from(txn).where(eq(txn.userId, userId)).limit(1),
    db.select({ id: income.id }).from(income).where(eq(income.userId, userId)).limit(1),
    db.select({ id: bill.id }).from(bill).where(eq(bill.userId, userId)).limit(1),
    db.select({ id: goal.id }).from(goal).where(eq(goal.userId, userId)).limit(1),
    db
      .select({ userId: settings.userId })
      .from(settings)
      .where(and(eq(settings.userId, userId), isNotNull(settings.balanceSetAt)))
      .limit(1),
  ]);
  return checks.some((r) => r.length > 0);
}

const TIMESTAMPS = ["createdAt", "updatedAt", "pausedAt", "deletedAt", "balanceSetAt"];
function revive(row: Row): Row {
  const out: Row = { ...row };
  for (const k of TIMESTAMPS) if (typeof out[k] === "string") out[k] = new Date(out[k] as string);
  return out;
}

/**
 * Writes a backup into `userId`'s data, in one transaction. Every id gets a fresh UUID (links between
 * rows are kept), so the same data can live in two databases, or two accounts, without clashing.
 * Existing data is refused unless `replace` is set; then everything of the user's is replaced.
 */
export async function importData(db: Db, userId: string, backup: PaisaBackup, opts: { replace?: boolean } = {}) {
  const d = backup.data;
  const ids = new Map<string, string>();
  const remap = (v: unknown) => {
    if (typeof v !== "string") return v;
    let n = ids.get(v);
    if (!n) ids.set(v, (n = crypto.randomUUID()));
    return n;
  };
  const prep = (r: Row, keys: string[]) => {
    const out = revive(strip(r));
    for (const k of keys) if (out[k] != null) out[k] = remap(out[k]);
    return { ...out, userId };
  };

  await db.transaction(async (tx) => {
    if (!opts.replace && (await hasOwnData(tx, userId))) {
      throw new UserError("This account already has data. Choose to replace it, or use an empty account.");
    }
    // Children first: spends point at bills and categories, contributions at goals.
    await tx.delete(txn).where(eq(txn.userId, userId));
    await tx.delete(income).where(eq(income.userId, userId));
    await tx.delete(goalContribution).where(eq(goalContribution.userId, userId));
    await tx.delete(goal).where(eq(goal.userId, userId));
    await tx.delete(bill).where(eq(bill.userId, userId));
    await tx.delete(category).where(eq(category.userId, userId));
    await tx.delete(settings).where(eq(settings.userId, userId));

    await tx.insert(settings).values({ ...(d.settings ? prep(d.settings, []) : {}), userId } as never);
    const insert = async (table: typeof category | typeof bill | typeof goal | typeof goalContribution | typeof txn | typeof income, list: Row[]) => {
      // Batches keep each statement well under Postgres's parameter limit.
      for (let i = 0; i < list.length; i += 500) await tx.insert(table).values(list.slice(i, i + 500) as never);
    };
    await insert(category, d.categories.map((r) => prep(r, ["id"])));
    await insert(bill, d.bills.map((r) => prep(r, ["id", "seriesId", "categoryId"])));
    await insert(goal, d.goals.map((r) => prep(r, ["id"])));
    await insert(goalContribution, d.goalContributions.map((r) => prep(r, ["id", "goalId"])));
    await insert(txn, d.transactions.map((r) => prep(r, ["id", "categoryId", "billId"])));
    await insert(income, d.incomes.map((r) => prep(r, ["id"])));
  });
}

/** Counts shown before and after a copy, so the user can see everything arrived. */
export function backupSummary(b: PaisaBackup) {
  return {
    transactions: b.data.transactions.length,
    incomes: b.data.incomes.length,
    bills: b.data.bills.length,
    goals: b.data.goals.filter((g) => g.deletedAt == null).length,
    categories: b.data.categories.length,
  };
}
