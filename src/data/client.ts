import type { DashboardData, LedgerData, RemindersData } from "@/lib/types";
import { HttpError } from "./errors";

/**
 * How the screens read data. The website fetches its own API with the session cookie; the Android app
 * swaps this module (see mobile/vite.config.mts) for one that reads the phone's database or calls the
 * paisa API with a bearer token. Writes go through `@/server/actions`, swapped the same way.
 */

export { HttpError };

async function getJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, cache: "no-store" });
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

const q = encodeURIComponent;

export const dataClient = {
  getDashboard: (month: string | null, signal?: AbortSignal) =>
    getJSON<DashboardData>(`/api/dashboard${month ? `?month=${q(month)}` : ""}`, signal),
  getLedger: (from: string, to: string, signal?: AbortSignal) =>
    getJSON<LedgerData>(`/api/ledger?from=${q(from)}&to=${q(to)}`, signal),
  getReminders: (from: string, to: string, signal?: AbortSignal) =>
    getJSON<RemindersData>(`/api/reminders?from=${q(from)}&to=${q(to)}`, signal),
};

export type DataClient = typeof dataClient;
