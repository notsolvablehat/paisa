import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { exportData } from "@/core/transfer";
import { db } from "@/db";
import { todayISO } from "@/lib/dates";
import { requireUserId, UnauthorizedError } from "@/server/session";

/**
 * "Download my data" on the website: the signed-in user's paisa backup (no login details) as a JSON file.
 * Same format as the app's export, so the app can restore it.
 */
export async function GET() {
  try {
    const userId = await requireUserId();
    const backup = await exportData(db, userId);
    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="paisa-backup-${todayISO()}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    }
    console.error("GET /api/export failed", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
