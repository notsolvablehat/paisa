"use client";

import { useTransition } from "react";
import { setMessageRead } from "@/server/messages";

export type MessageRowData = {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  source: string;
  when: string;
  hasAccount: boolean;
  unread: boolean;
};

/** One message as a single thin row; opening it shows the full message and marks it read. */
export function MessageRow({ m }: { m: MessageRowData }) {
  const [, start] = useTransition();
  const toggleRead = (read: boolean) => start(() => setMessageRead(m.id, read));
  return (
    <details
      className="group min-w-0 rounded-[14px] border border-(--p-line) bg-(--p-surface) open:border-(--p-fg3)"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && m.unread) toggleRead(true);
      }}
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span
          aria-label={m.unread ? "Unread" : undefined}
          className={`size-2 flex-none rounded-full ${m.unread ? "bg-(--p-accent)" : "bg-transparent"}`}
        />
        <span className={`w-36 flex-none truncate text-sm ${m.unread ? "font-semibold text-(--p-ink)" : "text-(--p-fg2)"}`}>
          {m.name}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-(--p-fg3)">
          <span className="text-(--p-fg2)">{m.topic}</span> · {m.message}
        </span>
        <span className="flex-none text-xs text-(--p-fg3) max-sm:hidden">{m.when}</span>
        <i className="ri-arrow-down-s-line flex-none text-(--p-fg3) transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-(--p-line) px-4 pt-3 pb-4 text-sm">
        <div className="text-(--p-fg3)">
          <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to paisa")}`}>{m.email}</a> · {m.when} ·{" "}
          {m.source}
          {m.hasAccount ? " · has an account" : ""}
        </div>
        <p className="mt-3 mb-3 whitespace-pre-wrap text-[15px] text-(--p-ink)">{m.message}</p>
        <button type="button" onClick={() => toggleRead(!m.unread)} className="text-sm text-(--p-accent) underline underline-offset-2">
          {m.unread ? "Mark read" : "Mark unread"}
        </button>
      </div>
    </details>
  );
}
