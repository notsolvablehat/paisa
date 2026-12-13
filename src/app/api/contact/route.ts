import { and, count, eq, gt } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { contactSchema } from "@/lib/contact";

const noStore = { "Cache-Control": "private, no-store" };
const PER_EMAIL_PER_HOUR = 3;
const ALL_PER_TEN_MINUTES = 60;

/**
 * The contact form, from the website and the app. Anyone may write; a signed-in sender (cookie or
 * the app's bearer token) is linked to their account. Limits: 3 messages an hour from one email,
 * and a cap on everything at once so a flood can't fill the table.
 */
export async function POST(req: NextRequest) {
  const parsed = contactSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ ok: false, error: first?.message ?? "Check the form and try again." }, { status: 400, headers: noStore });
  }
  const { company, ...msg } = parsed.data;
  // The hidden field was filled in: a bot. Say it worked and keep nothing.
  if (company) return NextResponse.json({ ok: true }, { headers: noStore });

  const email = msg.email.toLowerCase();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const t = schema.contactMessage;
  const [[mine], [all]] = await Promise.all([
    db.select({ n: count() }).from(t).where(and(eq(t.email, email), gt(t.createdAt, hourAgo))),
    db.select({ n: count() }).from(t).where(gt(t.createdAt, tenMinutesAgo)),
  ]);
  if ((mine?.n ?? 0) >= PER_EMAIL_PER_HOUR || (all?.n ?? 0) >= ALL_PER_TEN_MINUTES) {
    return NextResponse.json(
      { ok: false, error: "We've got your earlier messages. Please wait a little before sending another." },
      { status: 429, headers: noStore },
    );
  }

  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  await db.insert(t).values({ ...msg, email, userId: session?.user.id ?? null });
  return NextResponse.json({ ok: true }, { headers: noStore });
}
