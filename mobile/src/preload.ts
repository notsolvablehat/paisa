import type { QueryClient } from "@tanstack/react-query";
import { dashboardQuery, ledgerQuery, ledgerStart, remindersQuery, remindersRange } from "@/hooks/use-dashboard";
import { todayISO } from "@/lib/dates";
import { appState } from "./state";

/** Pages not opened yet keep their preloaded data this long (they refresh in the background when opened). */
const KEEP_MS = 30 * 60_000;

/**
 * Reads what the overview, Transactions and Reminders open with while the launch animation plays, so
 * they're drawn with data straight away. Call it once the saved mode is known. Resolves when the
 * overview's data is in (or failed: the page then shows its own error and "Try again"); never rejects.
 */
export async function preloadApp(qc: QueryClient): Promise<void> {
  const { mode, token, pending } = appState();
  const signedIn = mode === "local" || (mode === "remote" && !!token);
  if (!signedIn || (pending && token)) return; // the intro or a copy/upload flow comes first

  const today = todayISO();
  const reminders = remindersRange(today);
  const pages = () =>
    void Promise.all([
      qc.prefetchQuery({ ...ledgerQuery(ledgerStart(today), today), gcTime: KEEP_MS }),
      qc.prefetchQuery({ ...remindersQuery(reminders.from, reminders.to), gcTime: KEEP_MS }),
    ]);

  const overview = qc.prefetchQuery({ ...dashboardQuery(null), gcTime: KEEP_MS });
  // The phone's database answers one query at a time, so the overview goes first; the server takes them together.
  if (mode === "remote") pages();
  await overview;
  if (mode === "local") pages();
}
