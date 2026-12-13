import type { Metadata } from "next";
import Link from "next/link";
import { AppMark } from "@/components/brand/app-mark";
import { Copyright } from "@/components/brand/copyright";
import { Logo } from "@/components/dashboard/primitives";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const primary =
  "inline-flex h-11 items-center gap-2 rounded-full bg-(--p-primary) px-5 text-[15px] font-medium text-(--p-onPrimary) transition-colors hover:bg-(--p-primaryHover)";
const secondary =
  "inline-flex h-11 items-center rounded-full border border-(--p-line) px-5 text-[15px] font-medium transition-colors hover:bg-(--p-surface2)";

/** Any unknown URL (and notFound()): the logo, a friendly line and the ways back. */
export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-(--p-bg) text-(--p-ink)">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-48 -right-40 size-[460px] rounded-full bg-(--p-blob-warm) blur-2xl" />
        <div className="absolute -bottom-40 -left-40 size-[360px] rounded-full bg-(--p-blob-cool) blur-2xl" />
      </div>

      <header className="mx-auto flex h-16 w-full max-w-[1160px] items-center px-5 sm:px-8">
        <Link href="/" aria-label="paisa home">
          <Logo />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
        <AppMark size={64} />
        <p className="mt-8 text-[13px] font-semibold tracking-[.12em] text-(--p-accent) uppercase">Error 404</p>
        <h1 className="mt-3 font-display text-[clamp(34px,7vw,52px)] leading-[1.04] font-normal tracking-[-.04em] text-balance">
          This page isn&apos;t in the budget
        </h1>
        <p className="mt-4 max-w-[420px] text-[16px] leading-[1.6] text-pretty text-(--p-fg2)">
          The link may be old or mistyped. Your numbers are safe; let&apos;s get you back to them.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className={primary}>
            <i className="ri-home-5-line text-[17px]" aria-hidden />
            Go home
          </Link>
          <Link href="/sign-in" className={secondary}>
            Log in
          </Link>
          <Link href="/contact" className={secondary}>
            Contact
          </Link>
        </div>
      </main>

      <footer className="border-t border-(--p-line)">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-[13px] text-(--p-fg3) sm:px-8">
          <Copyright />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-(--p-ink)">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-(--p-ink)">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
