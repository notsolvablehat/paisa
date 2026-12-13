import { NextResponse, type NextRequest } from "next/server";
import { MUTATION_NAMES, type MutationName } from "@/core/mutations";
import { serveMutation, serveUndo } from "@/server/serve";

/**
 * The app's writes in server mode: POST /api/m/addSpend etc. with the same JSON input the website's
 * server actions take, and the same ActionResult back. Auth is the bearer token from app sign-in.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const body = await req.json().catch(() => null);
  const noStore = { headers: { "Cache-Control": "private, no-store" } };
  // Bearer only: the website writes through server actions, so a session cookie alone isn't accepted here.
  if (!/^Bearer\s/i.test(req.headers.get("authorization") ?? "")) {
    return NextResponse.json({ ok: false, error: "Your session expired. Sign in again." }, { status: 401, ...noStore });
  }
  if (action === "undo") return NextResponse.json(await serveUndo(body), noStore);
  if (!(MUTATION_NAMES as string[]).includes(action)) {
    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 404 });
  }
  const result = await serveMutation(action as MutationName, body);
  const status = !result.ok && result.error.startsWith("Your session expired") ? 401 : 200;
  return NextResponse.json(result, { status, ...noStore });
}
