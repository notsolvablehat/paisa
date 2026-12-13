import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LegalPage } from "@/components/legal/legal-page";
import { db, schema } from "@/db";
import { TOPIC_LABELS, type ContactTopic } from "@/lib/contact";
import { getSessionUser } from "@/server/session";
import { isOwnerEmail } from "@/server/owner";
import { setMessageRead } from "@/server/messages";

export const metadata: Metadata = { title: "Messages", robots: { index: false, follow: false } };

/** The owner's inbox of contact-form messages. Everyone else gets a 404. */
export default function MessagesPage() {
  return (
    <LegalPage title="Messages">
      <Suspense fallback={<p>Loading…</p>}>
        <Inbox />
      </Suspense>
    </LegalPage>
  );
}

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

async function Inbox() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (!isOwnerEmail(user.email)) notFound();
  const t = schema.contactMessage;
  const rows = await db.select().from(t).orderBy(desc(t.createdAt)).limit(200);
  const unread = rows.filter((r) => !r.readAt).length;
  if (rows.length === 0) return <p>No messages yet.</p>;
  return (
    <>
      <p>
        {rows.length} message{rows.length === 1 ? "" : "s"}, {unread} unread.
      </p>
      <ul className="mt-6 grid list-none gap-4 p-0!">
        {rows.map((m) => (
          <li
            key={m.id}
            className={`m-0! rounded-[20px] border p-5 ${m.readAt ? "border-(--p-line)" : "border-(--p-accent)"}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong>{m.name}</strong>
              <span className="text-sm text-(--p-fg3)">
                {when.format(m.createdAt)} · {m.source}
              </span>
            </div>
            <div className="text-sm">
              <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to paisa")}`}>{m.email}</a>
              {" · "}
              {TOPIC_LABELS[m.topic as ContactTopic] ?? m.topic}
              {m.userId ? " · has an account" : ""}
            </div>
            <p className="mt-3 mb-3 whitespace-pre-wrap text-(--p-ink)">{m.message}</p>
            <form action={setMessageRead.bind(null, m.id, !m.readAt)}>
              <button type="submit" className="text-sm text-(--p-accent) underline underline-offset-2">
                {m.readAt ? "Mark unread" : "Mark read"}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
