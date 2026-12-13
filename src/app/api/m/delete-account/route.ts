import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { requireUserId, UnauthorizedError } from "@/server/session";

/**
 * Deletes the signed-in account and everything in it (every table cascades from `user`). The app offers
 * this after copying an account onto the phone; the body must say { confirm: "delete" }.
 */
export async function POST(req: NextRequest) {
  try {
    // Only the app calls this, with its bearer token. A session cookie alone isn't enough, so no
    // other page can ride a signed-in browser into this (deleting or replacing everything, no password).
    if (!/^Bearer\s/i.test(req.headers.get("authorization") ?? "")) throw new UnauthorizedError();
    const userId = await requireUserId();
    const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
    if (body?.confirm !== "delete") {
      return NextResponse.json({ ok: false, error: "Confirm the deletion first." }, { status: 400 });
    }
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    return NextResponse.json({ ok: true, data: undefined });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    console.error("POST /api/m/delete-account failed", err);
    return NextResponse.json({ ok: false, error: "Something went wrong" }, { status: 500 });
  }
}
