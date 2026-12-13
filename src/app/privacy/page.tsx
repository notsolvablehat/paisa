import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What paisa keeps, where it keeps it, and what it never touches: no SMS reading, no bank linking, no ads, no tracking.",
  alternates: { canonical: "/privacy" },
};

/** The privacy policy, for the website and the Android app (Google Play links here). Keep it true to the code. */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="13 December 2026">
      <p>
        paisa is a budgeting app. You type in what you spend and earn, and it tells you what&apos;s safe to spend
        today. This page says what paisa keeps, where, and what it never does. It covers the website and the
        Android app.
      </p>

      <h2>The short version</h2>
      <ul>
        <li><strong>paisa never reads your SMS</strong>, your contacts, your photos or your location.</li>
        <li><strong>No bank linking.</strong> paisa only knows the numbers you type in.</li>
        <li><strong>No ads, no tracking, no analytics tools,</strong> and your data is never sold or shared for marketing.</li>
        <li>In the app you can keep everything <strong>on your phone only</strong>, with no account at all.</li>
        <li>You can delete your account and all of its data at any time.</li>
      </ul>

      <h2>Where your data lives</h2>
      <p><strong>On your phone (the app&apos;s phone mode).</strong> Your entries are stored in a database inside the app on your phone. They are not sent to paisa&apos;s servers. Backups you export are files you save, and you decide where they go. Uninstalling the app removes this data.</p>
      <p><strong>On paisa&apos;s servers (the website, and the app&apos;s server mode).</strong> When you create an account, paisa stores:</p>
      <ul>
        <li>your name and email address, and your password, which is stored only as a secure hash;</li>
        <li>what you enter: spends, income, bills, goals, categories, budgets, notes, amounts and dates;</li>
        <li>your sign-in sessions, with the IP address and device type each one came from, to keep your account secure.</li>
      </ul>
      <p>This is used only to run paisa for you: to show your numbers, sync them between your devices and keep your account safe.</p>
      <p><strong>Messages you send us.</strong> If you use the contact form, paisa keeps your name, email and message so it can reply. They&apos;re deleted with your account, or on request.</p>

      <h2>Who else handles it</h2>
      <p>paisa uses these providers, which process data only to provide their service to paisa:</p>
      <ul>
        <li><strong>Vercel</strong> hosts the website and servers, and keeps short-lived request logs.</li>
        <li><strong>Neon</strong> hosts the database where account data is stored.</li>
        <li><strong>Resend</strong> sends the password-reset emails you ask for. It receives your email address and the email itself, nothing else.</li>
      </ul>
      <p>Nobody else receives your data, unless the law requires it.</p>

      <h2>On your phone</h2>
      <ul>
        <li><strong>Notifications</strong> are worked out on your phone from your own data. They are off until you turn them on.</li>
        <li><strong>App lock</strong> uses Android&apos;s fingerprint, face or screen lock. paisa never sees your fingerprint or face, only whether the check passed.</li>
        <li><strong>The home-screen widget</strong> keeps today&apos;s safe-to-spend number in the app&apos;s own storage so it can show it.</li>
      </ul>

      <h2>Keeping it safe</h2>
      <p>Everything between your device and paisa&apos;s servers is encrypted (HTTPS). Every request is checked so you only ever see your own data.</p>

      <h2>Deleting your data</h2>
      <p>
        You can delete your account from the app (Settings › Delete account) or on the{" "}
        <Link href="/delete-account">delete account page</Link>. This removes your account and everything in it
        from paisa&apos;s database straight away. Copies may stay in the database provider&apos;s backups for a short
        time before they expire. Data kept in phone mode is deleted by clearing the app&apos;s data or uninstalling it.
      </p>

      <h2>Children</h2>
      <p>paisa is not meant for children under 13, and doesn&apos;t knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>If this policy changes, the new version will be posted here with a new date.</p>

      <h2>Contact</h2>
      <p>
        Questions about your data? Write on the <Link href="/contact">contact page</Link> (or Settings › Contact
        in the app)
        {CONTACT_EMAIL ? (
          <>
            , or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </>
        ) : null}
        .
      </p>
    </LegalPage>
  );
}
