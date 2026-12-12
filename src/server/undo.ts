import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { UndoStep } from "@/core/undo";

/**
 * Undo for every write. An action that changes data also describes how to reverse it (delete what it
 * created, put back old values, re-insert what it removed). That recipe goes back to the browser as a
 * signed token that expires after UNDO_WINDOW_MS; after that the change is permanent. The token is
 * HMAC-signed with the auth secret and bound to the user, so it can't be forged, reused by someone
 * else, or replayed later.
 */
export const UNDO_WINDOW_MS = 5_000;
/** Slack for slow networks: the browser already stops offering Undo at 5 s; this only lets a click made in time still land. */
const GRACE_MS = 10_000;

export type { UndoStep, UndoTable } from "@/core/undo";

type Payload = { u: string; e: number; s: UndoStep[] };

function secret() {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is not set");
  return s;
}
const sign = (body: string) => createHmac("sha256", secret()).update(`undo:${body}`).digest("base64url");

export function makeUndoToken(userId: string, steps: UndoStep[]): string {
  const body = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + UNDO_WINDOW_MS, s: steps } satisfies Payload)).toString(
    "base64url",
  );
  return `${body}.${sign(body)}`;
}

export class UndoRejected extends Error {}

/** Returns the steps, or throws UndoRejected (bad signature, someone else's, or too late). */
export function readUndoToken(token: string, userId: string): UndoStep[] {
  const [body, mac] = token.split(".");
  if (!body || !mac) throw new UndoRejected("That can't be undone.");
  const want = Buffer.from(sign(body)), got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) throw new UndoRejected("That can't be undone.");
  const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
  if (p.u !== userId) throw new UndoRejected("That can't be undone.");
  if (Date.now() > p.e + GRACE_MS) throw new UndoRejected("Too late to undo — that change is saved.");
  return p.s;
}
