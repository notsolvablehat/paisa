import { LOCAL_USER_ID } from "@/core/db";
import * as core from "@/core/queries";
import { HttpError } from "@/data/errors";
import { addDays, todayISO } from "@/lib/dates";
import type { DashboardData, LedgerData, RemindersData } from "@/lib/types";
import { localDb } from "../db/local";
import { appState } from "../state";
import { apiJSON } from "./remote";

/**
 * The app's version of `@/data/client`: the same reads the website makes, answered by the phone's
 * database in phone mode or by the paisa API in server mode.
 */

export { HttpError };

const q = encodeURIComponent;
const isLocal = () => appState().mode === "local";

/** Values from the database go through JSON on the website; do the same here so the shapes match exactly. */
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const dataClient = {
  async getDashboard(month: string | null, signal?: AbortSignal): Promise<DashboardData> {
    if (!isLocal()) return apiJSON(`/api/dashboard${month ? `?month=${q(month)}` : ""}`, { signal });
    const today = todayISO();
    return plain(await core.getDashboard(await localDb(), LOCAL_USER_ID, month ?? today.slice(0, 7), today));
  },
  async getLedger(from: string, to: string, signal?: AbortSignal): Promise<LedgerData> {
    if (!isLocal()) return apiJSON(`/api/ledger?from=${q(from)}&to=${q(to)}`, { signal });
    return plain(await core.getLedger(await localDb(), LOCAL_USER_ID, from || addDays(to, -89), to));
  },
  async getReminders(from: string, to: string, signal?: AbortSignal): Promise<RemindersData> {
    if (!isLocal()) return apiJSON(`/api/reminders?from=${q(from)}&to=${q(to)}`, { signal });
    return plain(await core.getReminders(await localDb(), LOCAL_USER_ID, from, to));
  },
};
