import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of use",
  description:
    "The plain terms for using paisa: it's free, provided as-is, not financial advice, and you can delete your account at any time.",
  alternates: { canonical: "/terms" },
};

/** Terms of use for the website and the Android app. Keep them short, plain and true to how paisa works. */
export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="13 December 2026">
      <p>
        These terms cover the paisa website and the Android app. By using paisa you agree to them. They&apos;re
        short, and written to be read.
      </p>

      <h2>Who runs paisa</h2>
      <p>
        paisa is run by an independent developer in India. You can reach them on the{" "}
        <Link href="/contact">contact page</Link>.
      </p>

      <h2>It&apos;s free</h2>
      <p>
        paisa costs nothing to use. There are no ads and no paid plans. If that ever changes, you&apos;ll be told
        before anything is charged, and nothing you already have will be held back.
      </p>

      <h2>It&apos;s a tool, not financial advice</h2>
      <p>
        paisa does sums on the numbers you give it: what&apos;s left of your budget, what&apos;s due and what&apos;s
        safe to spend today. It isn&apos;t a bank, an adviser or a financial service, and nothing it shows is
        financial, tax or investment advice. Decisions about your money are yours.
      </p>

      <h2>What you enter is up to you</h2>
      <p>
        paisa doesn&apos;t connect to your bank, so its numbers are only as right as what you type in. You&apos;re
        responsible for what you enter and for keeping your password safe. Please don&apos;t use paisa to break the
        law, to attack or overload the service, or to get at anyone else&apos;s account.
      </p>

      <h2>Provided as-is</h2>
      <p>
        paisa is provided as-is, without any guarantee that it will be free of mistakes or always available. The
        website may be down for maintenance or because of problems outside the developer&apos;s control. Export a
        backup now and then if your data matters to you (in the app: Settings › Storage &amp; backup; on the
        website: Download my data in the menu under your picture).
      </p>
      <p>
        As far as the law allows, the developer isn&apos;t liable for losses that come from using paisa or from not
        being able to use it, including decisions made on the numbers it shows.
      </p>

      <h2>Your data</h2>
      <p>
        Your entries belong to you. The <Link href="/privacy">privacy policy</Link> says what paisa keeps, where,
        and who else handles it. In the app&apos;s phone mode, your data stays on your phone and never reaches
        paisa&apos;s servers.
      </p>

      <h2>Ending things</h2>
      <p>
        You can stop using paisa at any time and{" "}
        <Link href="/delete-account">delete your account</Link>, which removes everything in it. An account used to
        abuse the service may be suspended or deleted. If paisa ever shuts down, the aim is to give notice and time to
        download your data first.
      </p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of India.</p>

      <h2>Changes</h2>
      <p>
        If these terms change, the new version will be posted here with a new date. Big changes will also be mentioned on
        the website or in the app.
      </p>
    </LegalPage>
  );
}
