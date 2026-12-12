import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { exportData } from "@/core/transfer";
import { requireUserId, UnauthorizedError } from "@/server/session";

/** All of the signed-in user's data as a paisa backup (no login details). The app uses it to copy an account onto the phone. */
export async function GET() {
  try {
    const userId = await requireUserId();
    return NextResponse.json(await exportData(db, userId), { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("GET /api/m/export failed", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
