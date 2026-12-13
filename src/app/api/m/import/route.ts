import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { UserError } from "@/core/mutations";
import { importData, parseBackup } from "@/core/transfer";
import { requireUserId, UnauthorizedError } from "@/server/session";

/** Largest upload accepted, about 25 MB of JSON. */
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Uploads phone data into the signed-in account: POST { backup, replace }. Refused when the account
 * already has data, unless `replace` is true (then the account's data is replaced).
 */
export async function POST(req: NextRequest) {
  try {
    // Only the app calls this, with its bearer token. A session cookie alone isn't enough, so no
    // other page can ride a signed-in browser into this (deleting or replacing everything, no password).
    if (!/^Bearer\s/i.test(req.headers.get("authorization") ?? "")) throw new UnauthorizedError();
    const userId = await requireUserId();
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "That backup is too large." }, { status: 413 });
    }
    const body = (await req.json().catch(() => null)) as { backup?: unknown; replace?: unknown } | null;
    await importData(db, userId, parseBackup(body?.backup), { replace: body?.replace === true });
    return NextResponse.json({ ok: true, data: undefined });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    if (err instanceof UserError) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    console.error("POST /api/m/import failed", err);
    return NextResponse.json({ ok: false, error: "Something went wrong" }, { status: 500 });
  }
}
