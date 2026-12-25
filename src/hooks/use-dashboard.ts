"use client";

import { useUI } from "@/stores/ui";
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useToastStack } from "@/components/arc/toast-stack/toast-stack";
import { undo, type ActionResult } from "@/server/actions";
import { dataClient, HttpError } from "@/data/client";
import { addDays } from "@/lib/dates";

export { HttpError };

export const dashboardKey = (month: string | null) =>
  ["dashboard", month ?? "current"] as const;

/** A 401 means signed out: asking again won't help. Anything else gets one more try. */
const retry = (count: number, err: Error) =>
  !(err instanceof HttpError && err.status === 401) && count < 1;

/*
 * The reads themselves, apart from the hooks: the Android app also runs them during its launch
 * animation (mobile/src/preload.ts), and they only help if the keys and date ranges match exactly.
 */
export const dashboardQuery = (month: string | null) =>
  queryOptions({
    queryKey: dashboardKey(month),
    queryFn: ({ signal }) => dataClient.getDashboard(month, signal),
    retry,
  });
export const ledgerQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["dashboard", "ledger", from, to] as const,
    queryFn: ({ signal }) => dataClient.getLedger(from, to, signal),
    retry,
  });
export const remindersQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["dashboard", "reminders", from, to] as const,
    queryFn: ({ signal }) => dataClient.getReminders(from, to, signal),
    retry,
  });

/** What Transactions shows until a range is picked: the 90 days ending on `to`. */
export const ledgerStart = (to: string) => addDays(to, -89);
/** What Reminders shows until a range is picked. */
export const remindersRange = (today: string) => ({
  from: addDays(today, -30),
  to: addDays(today, 90),
});

export function useDashboard(month: string | null) {
  return useQuery({
    ...dashboardQuery(month),
    placeholderData: keepPreviousData,
  });
}

/** Toasts from anywhere in the app (uiarc toast stack). */
export function useToast() {
  const { toast } = useToastStack();
  return {
    success: (title: string, description?: string) =>
      toast({ type: "success", title, description }),
    error: (title: string, description?: string) =>
      toast({ type: "error", title, description }),
    info: (
      title: string,
      opts: {
        description?: string;
        action?: { label: string; onClick: () => void };
        duration?: number;
      } = {},
    ) =>
      toast({
        type: "info",
        title,
        description: opts.description,
        action: opts.action,
        duration: opts.duration,
      }),
  };
}

/** How long the Undo button is offered; the server refuses undo tokens after the same window. */
export const UNDO_MS = 5_000;

type Message = string | { title: string; description?: string };

/**
 * Runs a server action, shows its error as a toast, and refreshes the dashboard on success.
 * The server is the source of truth for every number.
 *
 * Every write returns an undo token: the success toast then carries an Undo button for 5 s. After
 * that the token expires on the server and the change is permanent. `success` names what happened
 * (a string, or built from the result and input).
 */
export function useAction<I, O>(
  fn: (input: I) => Promise<ActionResult<O>>,
  opts: { success?: Message | ((data: O, input: I) => Message) } = {},
) {
  const qc = useQueryClient();
  const toast = useToast();

  const runUndo = async (token: string, deadline: number) => {
    // The toast pauses while hovered; the offer itself doesn't.
    if (Date.now() > deadline)
      return toast.error("Too late to undo", "That change is saved.");
    const res = await undo({ token });
    await qc.invalidateQueries({ queryKey: ["dashboard"] });
    if (res.ok) toast.success("Undone");
    else toast.error(res.error);
  };

  return useMutation({
    mutationFn: async (input: I) => {
      const res = await fn(input);
      if (!res.ok) throw new Error(res.error);
      const raw =
        typeof opts.success === "function"
          ? opts.success(res.data, input)
          : opts.success;
      const msg = typeof raw === "string" ? { title: raw } : raw;
      if (res.undo) {
        const token = res.undo;
        const deadline = Date.now() + UNDO_MS;
        toast.info(msg?.title ?? "Saved", {
          description: msg?.description,
          duration: UNDO_MS,
          action: {
            label: "Undo",
            onClick: () => void runUndo(token, deadline),
          },
        });
      } else if (msg) toast.success(msg.title, msg.description);
      return res.data;
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Something went wrong"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["dashboard"] }),
  });
}

/** Spends + income in a date range. Keyed under "dashboard" so every mutation refreshes it too. */
export function useLedger(from: string, to: string) {
  return useQuery({
    ...ledgerQuery(from, to),
    placeholderData: keepPreviousData,
  });
}

export function useReminders(from: string, to: string) {
  return useQuery({
    ...remindersQuery(from, to),
    placeholderData: keepPreviousData,
  });
}

/**
 * Forget everything cached for the previous account. Query keys aren't scoped by user,
 * so without this a client-side sign-out → sign-in showed the old account until reload.
 */
export function useResetSession() {
  const qc = useQueryClient();
  return () => {
    qc.cancelQueries();
    qc.clear();
    useUI.getState().reset();
  };
}
