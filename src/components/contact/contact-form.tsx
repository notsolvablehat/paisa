"use client";

import { useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { CONTACT_TOPICS, TOPIC_LABELS, contactSchema, type ContactTopic } from "@/lib/contact";

/**
 * The contact form, shared by the website (/contact) and the app (Settings › Contact). `send` posts it
 * (the website to its own /api/contact, the app to the server with its token) and returns an error or null.
 */
export function ContactForm({
  source,
  defaults,
  send,
  onSent,
}: {
  source: "website" | "app";
  defaults?: { name?: string; email?: string };
  send: (body: unknown) => Promise<string | null>;
  onSent?: () => void;
}) {
  const [topic, setTopic] = useState<ContactTopic>("Help");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div role="status" className="rounded-[var(--radius-card,20px)] border border-(--p-line) bg-(--p-surface) p-6">
        <i className="ri-mail-check-line text-[28px] text-(--p-pos)" aria-hidden />
        <p className="mt-3 text-[17px] font-medium text-(--p-ink)">Thanks, your message is in.</p>
        <p className="mt-1 text-[15px] text-(--p-fg2)">We read every one and reply by email, usually within a couple of days.</p>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: String(f.get("name") ?? ""),
      email: String(f.get("email") ?? ""),
      topic,
      message: String(f.get("message") ?? ""),
      source,
      company: String(f.get("company") ?? ""),
    };
    const check = contactSchema.safeParse(body);
    if (!check.success) return setError(check.error.issues[0]?.message ?? "Check the form and try again.");
    setBusy(true);
    setError(null);
    const err = await send(body);
    setBusy(false);
    if (err) return setError(err);
    setSent(true);
    onSent?.();
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <Input label="Your name" name="name" autoComplete="name" maxLength={100} required defaultValue={defaults?.name ?? ""} />
      <Input label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={defaults?.email ?? ""} description="We'll reply here." />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-(--p-ink)">What&apos;s it about?</legend>
        <div className="flex flex-wrap gap-2">
          {CONTACT_TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => setTopic(t)}
              className={`rounded-full border px-3.5 py-2 text-sm transition-colors ${
                topic === t ? "border-(--p-ink) bg-(--p-ink) text-(--p-bg)" : "border-(--p-line) text-(--p-fg2)"
              }`}
            >
              {TOPIC_LABELS[t]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-(--p-ink)">Message</span>
        <textarea
          name="message"
          required
          rows={6}
          maxLength={4000}
          placeholder={topic === "Bug" ? "What happened, and what did you expect? Which screen were you on?" : "Write to us…"}
          className="min-h-36 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface) px-3.5 py-3 text-base text-(--p-ink) outline-none focus:border-(--p-fg3)"
        />
      </label>
      {/* Hidden from people; bots fill it in (see /api/contact). */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && (
        <div role="alert" className="rounded-[var(--radius-control)] border border-(--p-warnLine) bg-(--p-warnTint) px-3.5 py-2.5 text-[13px] text-(--p-warn)">
          {error}
        </div>
      )}
      <div>
        <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto">
          Send message
        </Button>
      </div>
    </form>
  );
}
