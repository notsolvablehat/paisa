import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { todayISO } from "@/lib/dates";
import type { Db } from "./db";
import { applyUndo, runMutation } from "./mutations";
import { getDashboard, getLedger } from "./queries";
import { provisionNewUser } from "./provision";
import { exportData, hasOwnData, importData } from "./transfer";

/**
 * The shared core against a real Postgres (PGlite, in memory), migrated with the website's own
 * migrations: the same setup the Android app uses in phone mode.
 */

const root = join(__dirname, "../..");
const journal = JSON.parse(readFileSync(join(root, "drizzle/meta/_journal.json"), "utf8")) as { entries: { tag: string }[] };

async function freshDb(): Promise<Db> {
  const client = new PGlite();
  for (const { tag } of journal.entries) {
    const sql = readFileSync(join(root, `drizzle/${tag}.sql`), "utf8");
    for (const s of sql.split("--> statement-breakpoint")) if (s.trim()) await client.exec(s);
  }
  for (const id of ["a", "b"]) await client.query(`insert into "user" (id, name, email) values ($1, $1, $1 || '@x')`, [id]);
  return drizzle(client, { schema, casing: "snake_case" }) as unknown as Db;
}

let db: Db;
beforeEach(async () => {
  db = await freshDb();
  await provisionNewUser(db, "a");
});

const today = todayISO();
const month = today.slice(0, 7);

async function ok<T>(p: Promise<{ ok: true; data: T; steps: unknown[] } | { ok: false; error: string }>) {
  const r = await p;
  if (!r.ok) throw new Error(r.error);
  return r;
}

describe("core on PGlite", () => {
  it("adds a spend and shows it on the dashboard and ledger", async () => {
    const d0 = await getDashboard(db, "a", month, today);
    const cat = d0.categories[0];
    await ok(runMutation(db, "a", "addSpend", { amount: 25_000, categoryId: cat.id, note: "lunch", date: today }));
    const d1 = await getDashboard(db, "a", month, today);
    expect(d1.transactions).toHaveLength(1);
    expect(d1.transactions[0]).toMatchObject({ amount: 25_000, note: "lunch", date: today });
    const ledger = await getLedger(db, "a", today, today);
    expect(ledger.rows).toHaveLength(1);
  });

  it("splits a spend equally between categories, and undo removes every part", async () => {
    const [c1, c2, c3] = (await getDashboard(db, "a", month, today)).categories;
    const split = await ok(
      runMutation(db, "a", "addSplitSpend", { amount: 20_000, categoryIds: [c1.id, c2.id, c3.id], note: "mall", date: today }),
    );
    const { transactions } = await getDashboard(db, "a", month, today);
    const by = new Map(transactions.map((t) => [t.categoryId, t.amount]));
    expect([by.get(c1.id), by.get(c2.id), by.get(c3.id)]).toEqual([6_667, 6_667, 6_666]);
    expect(transactions.every((t) => t.note === "mall")).toBe(true);
    await applyUndo(db, "a", split.steps as never);
    expect((await getDashboard(db, "a", month, today)).transactions).toHaveLength(0);
    expect((await runMutation(db, "a", "addSplitSpend", { amount: 100, categoryIds: [c1.id, c1.id], date: today })).ok).toBe(false);
  });

  it("rejects bad input with a readable message", async () => {
    const r = await runMutation(db, "a", "addSpend", { amount: 0, categoryId: "x", date: today });
    expect(r).toEqual({ ok: false, error: "Enter an amount" });
  });

  it("deletes a goal with a reason, hides it, and undo brings it back", async () => {
    await ok(runMutation(db, "a", "createGoal", { name: "Bike", target: 100_000, monthly: 10_000 }));
    const [g] = (await getDashboard(db, "a", month, today)).goals;
    const del = await ok(runMutation(db, "a", "deleteGoal", { goalId: g.id, reason: "Bought it" }));
    expect((await getDashboard(db, "a", month, today)).goals).toHaveLength(0);
    await applyUndo(db, "a", del.steps as never);
    expect((await getDashboard(db, "a", month, today)).goals).toHaveLength(1);
  });

  it("pays a monthly bill, creates the next one, and unpaying removes both", async () => {
    await ok(runMutation(db, "a", "addBill", { name: "Rent", amount: 1_000_000, dueOn: today, recurrence: "Monthly" }));
    const bill = (await getDashboard(db, "a", month, today)).bills[0];
    await ok(runMutation(db, "a", "setBillPaid", { billId: bill.id, paid: true }));
    expect((await getDashboard(db, "a", month, today)).transactions).toHaveLength(1);
    await ok(runMutation(db, "a", "setBillPaid", { billId: bill.id, paid: false }));
    expect((await getDashboard(db, "a", month, today)).transactions).toHaveLength(0);
  });

  it("edits and deletes income, and undo restores each", async () => {
    await ok(runMutation(db, "a", "addIncome", { amount: 5_000_000, source: "Salary", note: "Dec pay", date: today }));
    const [inc] = (await getDashboard(db, "a", month, today)).income;
    const edit = await ok(
      runMutation(db, "a", "updateIncome", { id: inc.id, amount: 4_500_000, source: "Freelance", note: "fixed", date: today }),
    );
    expect((await getDashboard(db, "a", month, today)).income[0]).toMatchObject({ amount: 4_500_000, source: "Freelance", note: "fixed" });
    await applyUndo(db, "a", edit.steps as never);
    expect((await getDashboard(db, "a", month, today)).income[0]).toMatchObject({ amount: 5_000_000, source: "Salary", note: "Dec pay" });

    // Another user can't touch it.
    expect(await runMutation(db, "b", "deleteIncome", { id: inc.id })).toEqual({ ok: false, error: "That income was not found." });
    const del = await ok(runMutation(db, "a", "deleteIncome", { id: inc.id }));
    expect((await getDashboard(db, "a", month, today)).income).toHaveLength(0);
    await applyUndo(db, "a", del.steps as never);
    expect((await getDashboard(db, "a", month, today)).income).toHaveLength(1);
  });

  it("keeps a loan a loan when its income is edited", async () => {
    await ok(
      runMutation(db, "a", "addIncome", {
        amount: 100_000,
        source: "Loan",
        date: today,
        loan: { instalment: 100_000, count: 1, firstDue: today },
      }),
    );
    const [loan] = (await getDashboard(db, "a", month, today)).income;
    const r = await runMutation(db, "a", "updateIncome", { id: loan.id, amount: 100_000, source: "Salary", date: today });
    expect(r.ok).toBe(false);
    await ok(runMutation(db, "a", "updateIncome", { id: loan.id, amount: 90_000, source: "Loan", date: today }));
    expect((await getDashboard(db, "a", month, today)).income[0].amount).toBe(90_000);
  });

  it("doesn't count spends alone as a known balance", async () => {
    const cat = (await getDashboard(db, "a", month, today)).categories[0];
    await ok(runMutation(db, "a", "addSpend", { amount: 600_000, categoryId: cat.id, date: today }));
    expect((await getDashboard(db, "a", month, today)).balanceKnown).toBe(false);
  });

  it("sets the balance", async () => {
    await ok(runMutation(db, "a", "setBalance", { amount: 5_000_000 }));
    const d = await getDashboard(db, "a", month, today);
    expect(d.balance).toBe(5_000_000);
    expect(d.balanceKnown).toBe(true);
  });

  it("copies a user's data to another user with fresh ids, and refuses a non-empty target", async () => {
    const cat = (await getDashboard(db, "a", month, today)).categories[0];
    await ok(runMutation(db, "a", "addSpend", { amount: 999, categoryId: cat.id, date: today }));
    await ok(runMutation(db, "a", "addBill", { name: "Gym", amount: 150_000, dueOn: today, recurrence: "Monthly" }));
    await ok(runMutation(db, "a", "createGoal", { name: "Trip", target: 50_000, monthly: 5_000 }));
    const goalId = (await getDashboard(db, "a", month, today)).goals[0].id;
    await ok(runMutation(db, "a", "contributeToGoal", { goalId, amount: 2_000, date: today }));

    const backup = await exportData(db, "a");
    expect(await hasOwnData(db, "b")).toBe(false);
    await importData(db, "b", backup);

    const a = await getDashboard(db, "a", month, today);
    const b = await getDashboard(db, "b", month, today);
    expect(b.transactions.map((t) => t.amount)).toEqual(a.transactions.map((t) => t.amount));
    expect(b.goals[0]).toMatchObject({ name: "Trip", assigned: 2_000 });
    expect(b.transactions[0].id).not.toBe(a.transactions[0].id);
    await expect(importData(db, "b", backup)).rejects.toThrow("already has data");
    await importData(db, "b", backup, { replace: true });
    expect((await getDashboard(db, "b", month, today)).transactions).toHaveLength(1);
  });
});
