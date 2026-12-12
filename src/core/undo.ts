import { and, eq, inArray } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Db } from "./db";

/**
 * How to reverse a write: delete what it created, put back old values, or re-insert what it removed.
 * Every mutation records its steps; the server signs them into a short-lived token, the phone keeps
 * them in memory for the same window.
 */
const { settings, category, transaction: txn, income, goal, goalContribution, bill } = schema;
const TABLES = { txn, income, goal, goalContribution, bill, category } as const;
export type UndoTable = keyof typeof TABLES;

type Row = Record<string, unknown>;
export type UndoStep =
  | { op: "del"; table: UndoTable; ids: string[] }
  | { op: "ins"; table: UndoTable; rows: Row[] }
  | { op: "upd"; table: UndoTable; id: string; set: Row }
  | { op: "settings"; set: Row };

/** JSON turned timestamps into strings; Drizzle wants Dates back for timestamp columns. */
const TIMESTAMP_KEYS = new Set(["createdAt", "updatedAt", "pausedAt", "deletedAt", "balanceSetAt"]);
function revive(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[k] = TIMESTAMP_KEYS.has(k) && typeof v === "string" ? new Date(v) : v;
  return out;
}

/** Runs the steps in order inside the caller's transaction. Every statement is scoped to the user. */
export async function runUndo(tx: Db, userId: string, steps: UndoStep[]) {
  for (const s of steps) {
    if (s.op === "settings") {
      await tx.update(settings).set(revive(s.set)).where(eq(settings.userId, userId));
      continue;
    }
    const t = TABLES[s.table];
    if (s.op === "del") {
      if (s.ids.length) await tx.delete(t).where(and(inArray(t.id, s.ids), eq(t.userId, userId)));
    } else if (s.op === "ins") {
      if (s.rows.length)
        await tx
          .insert(t)
          .values(s.rows.map((r) => ({ ...revive(r), userId })) as never)
          .onConflictDoNothing();
    } else {
      await tx
        .update(t)
        .set(revive(s.set) as never)
        .where(and(eq(t.id, s.id), eq(t.userId, userId)));
    }
  }
}
