import Link from "next/link";
import type { ReactNode } from "react";
import { Copyright } from "@/components/brand/copyright";
import { Logo } from "@/components/dashboard/primitives";

/** A plain reading page (privacy, terms, contact, account deletion): the logo, a title, the text. */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-(--p-bg) text-(--p-ink)">
      <header className="border-b border-(--p-line)">
        <div className="mx-auto flex h-16 max-w-[720px] items-center px-5 sm:px-8">
          <Link href="/" aria-label="paisa home">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="font-display text-[40px] leading-[1.05] font-light tracking-[-0.04em] sm:text-[52px]">{title}</h1>
        {updated && <p className="mt-3 text-sm text-(--p-fg3)">Last updated {updated}</p>}
        <div className="legal-prose mt-10">{children}</div>
      </main>
      <footer className="border-t border-(--p-line)">
        <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-(--p-fg3) sm:px-8">
          <Copyright />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/contact" className="hover:text-(--p-ink)">Contact</Link>
            <Link href="/privacy" className="hover:text-(--p-ink)">Privacy</Link>
            <Link href="/terms" className="hover:text-(--p-ink)">Terms</Link>
            <Link href="/delete-account" className="hover:text-(--p-ink)">Delete account</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
