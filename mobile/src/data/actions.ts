import { LOCAL_USER_ID } from "@/core/db";
import {
  applyUndo,
  errorMessage,
  runMutation,
  type ActionResult,
  type MutationInput,
  type MutationName,
  type MutationOutput,
} from "@/core/mutations";
import type { UndoStep } from "@/core/undo";
import { localDb } from "../db/local";
import { tapFailed, tapSaved, tapUndone } from "../haptics";
import { appState } from "../state";
import { api, OFFLINE, UNREACHABLE } from "./remote";

/**
 * The app's version of `@/server/actions`: the same named writes the screens call. Phone mode runs the
 * shared core mutation on the phone's database; server mode posts it to /api/m/<name>.
 */

export type { ActionResult };

const FAILED = "Something went wrong. Please try again.";
const EXPIRED = "Your session expired. Sign in again.";

/** Undo window, as on the server: the toast offers Undo for 5 s, plus a little slack for a late tap. */
const UNDO_MS = 5_000 + 10_000;
const pendingUndo = new Map<string, { steps: UndoStep[]; until: number }>();

async function runLocal<N extends MutationName>(name: N, input: unknown): Promise<ActionResult<MutationOutput<N>>> {
  try {
    const r = await runMutation(await localDb(), LOCAL_USER_ID, name, input);
    if (!r.ok) return r;
    if (!r.steps.length) return { ok: true, data: r.data };
    const token = crypto.randomUUID();
    // Forget expired entries as new ones arrive, so the list stays small however long the app is open.
    const now = Date.now();
    for (const [k, v] of pendingUndo) if (now > v.until) pendingUndo.delete(k);
    pendingUndo.set(token, { steps: r.steps, until: Date.now() + UNDO_MS });
    return { ok: true, data: r.data, undo: token };
  } catch (err) {
    console.error(`Mutation ${name} failed`, err);
    return { ok: false, error: FAILED };
  }
}

async function runRemote<T>(path: string, input: unknown): Promise<ActionResult<T>> {
  try {
    const res = await api(`/api/m/${path}`, { method: "POST", body: JSON.stringify(input ?? null) });
    if (res.status === 401) return { ok: false, error: EXPIRED };
    return (await res.json()) as ActionResult<T>;
  } catch (err) {
    const message = (err as Error)?.message;
    return { ok: false, error: message === OFFLINE || message === UNREACHABLE ? message : FAILED };
  }
}

/** After every write: a small vibration to feel it. (Reminders re-plan from the refreshed data.) */
function after<R extends ActionResult<unknown>>(r: R, feel: () => void): R {
  if (r.ok) feel();
  else tapFailed();
  return r;
}

function call<N extends MutationName>(name: N) {
  return async (input: MutationInput<N>): Promise<ActionResult<MutationOutput<N>>> =>
    after(
      appState().mode === "local" ? await runLocal(name, input) : await runRemote<MutationOutput<N>>(name, input),
      tapSaved,
    );
}

export const addSpend = call("addSpend");
export const addSplitSpend = call("addSplitSpend");
export const updateSpend = call("updateSpend");
export const deleteSpend = call("deleteSpend");
export const addIncome = call("addIncome");
export const updateIncome = call("updateIncome");
export const deleteIncome = call("deleteIncome");
export const createGoal = call("createGoal");
export const contributeToGoal = call("contributeToGoal");
export const setGoalPaused = call("setGoalPaused");
export const deleteGoal = call("deleteGoal");
export const addBill = call("addBill");
export const setBillPaid = call("setBillPaid");
export const updateBill = call("updateBill");
export const deleteBill = call("deleteBill");
export const updateBudget = call("updateBudget");
export const updateCategoryBudget = call("updateCategoryBudget");
export const createCategory = call("createCategory");
export const setBalance = call("setBalance");

export async function undo(input: { token: string }): Promise<ActionResult> {
  return after(await undoNow(input), tapUndone);
}

async function undoNow(input: { token: string }): Promise<ActionResult> {
  if (appState().mode !== "local") return runRemote("undo", input);
  const entry = pendingUndo.get(input.token);
  pendingUndo.delete(input.token);
  if (!entry) return { ok: false, error: "That can't be undone." };
  if (Date.now() > entry.until) return { ok: false, error: "Too late to undo — that change is saved." };
  try {
    await applyUndo(await localDb(), LOCAL_USER_ID, entry.steps);
    return { ok: true, data: undefined };
  } catch (err) {
    const msg = errorMessage(err);
    if (!msg) console.error("Undo failed", err);
    return { ok: false, error: msg ?? FAILED };
  }
}
