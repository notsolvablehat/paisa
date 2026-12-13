import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LegalPage } from "@/components/legal/legal-page";
import { db, schema } from "@/db";
import { TOPIC_LABELS, type ContactTopic } from "@/lib/contact";
import { getSessionUser } from "@/server/session";
import { isOwnerEmail } from "@/server/owner";
import { MessageRow } from "./message-row";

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
        {rows.length} message{rows.length === 1 ? "" : "s"}, {unread} unread. Tap one to read it.
      </p>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-2">
        {rows.map((m) => (
          <MessageRow
            key={m.id}
            m={{
              id: m.id,
              name: m.name,
              email: m.email,
              topic: TOPIC_LABELS[m.topic as ContactTopic] ?? m.topic,
              message: m.message,
              source: m.source,
              when: when.format(m.createdAt),
              hasAccount: Boolean(m.userId),
              unread: !m.readAt,
            }}
          />
        ))}
      </div>
    </>
  );
}
