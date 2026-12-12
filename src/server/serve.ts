import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  applyUndo,
  errorMessage,
  runMutation,
  type ActionResult,
  type MutationName,
  type MutationOutput,
} from "@/core/mutations";
import { requireUserId, UnauthorizedError } from "./session";
import { makeUndoToken, readUndoToken, UndoRejected } from "./undo";

const EXPIRED = "Your session expired. Sign in again.";
const FAILED = "Something went wrong. Please try again.";

/**
 * Runs one core mutation for the signed-in user (cookie or bearer token) and turns the result into an
 * ActionResult: undo steps become a signed token, and no stack trace or SQL reaches the client.
 * Server actions and the app's /api/m endpoints both go through here.
 */
export async function serveMutation<N extends MutationName>(
  name: N,
  raw: unknown,
): Promise<ActionResult<MutationOutput<N>>> {
  try {
    const userId = await requireUserId();
    const r = await runMutation(db, userId, name, raw);
    if (!r.ok) return r;
    return r.steps.length ? { ok: true, data: r.data, undo: makeUndoToken(userId, r.steps) } : { ok: true, data: r.data };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) return { ok: false, error: EXPIRED };
    console.error(`Mutation ${name} failed`, err);
    return { ok: false, error: FAILED };
  }
}

const undoInput = z.object({ token: z.string().min(1).max(500_000) });

/** Reverses a write using the token it returned. Works for UNDO_WINDOW_MS (5 s); after that the change is permanent. */
export async function serveUndo(raw: unknown): Promise<ActionResult> {
  try {
    const userId = await requireUserId();
    const parsed = undoInput.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "That can't be undone." };
    await applyUndo(db, userId, readUndoToken(parsed.data.token, userId));
    return { ok: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) return { ok: false, error: EXPIRED };
    if (err instanceof UndoRejected) return { ok: false, error: err.message };
    const msg = errorMessage(err);
    if (msg) return { ok: false, error: msg };
    console.error("Undo failed", err);
    return { ok: false, error: FAILED };
  }
}
