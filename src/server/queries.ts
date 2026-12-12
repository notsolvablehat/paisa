import "server-only";
import { db } from "@/db";
import * as core from "@/core/queries";

/** Server-side reads: the shared core queries, run against the server's Postgres. Always scoped by `userId`. */
export const getDashboard = (userId: string, month: string, today: string) => core.getDashboard(db, userId, month, today);
export const getLedger = (userId: string, from: string, to: string) => core.getLedger(db, userId, from, to);
export const getReminders = (userId: string, from: string, to: string) => core.getReminders(db, userId, from, to);
export { LEDGER_LIMIT } from "@/core/queries";
