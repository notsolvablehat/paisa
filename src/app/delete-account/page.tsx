import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "Delete your paisa account and all of its data.",
  alternates: { canonical: "/delete-account" },
};

/** Account deletion. Google Play needs a web page for this as well as the option inside the app. */
export default function DeleteAccountPage() {
  return (
    <LegalPage title="Delete your account">
      <p>
        Deleting your paisa account removes it and <strong>everything in it</strong> from paisa&apos;s servers
        straight away: your spends, income, bills, goals, categories, budgets and sign-ins. This can&apos;t be undone.
        Copies may stay in the database provider&apos;s backups for a short time before they expire.
      </p>
      <p>Want a copy first? In the Android app, Settings › Storage &amp; backup › Export a backup saves everything to a file.</p>

      <h2>In the Android app</h2>
      <ol>
        <li>Open paisa and tap your picture at the top right.</li>
        <li>Tap Settings, then Delete account.</li>
        <li>Enter your password and confirm.</li>
      </ol>

      <h2>Here on the website</h2>
      <DeleteAccountForm />

      <h2>Data kept only on your phone</h2>
      <p>
        If you use the app in phone mode without an account, there&apos;s nothing on paisa&apos;s servers. To delete
        it, clear paisa&apos;s data in Android Settings › Apps › paisa › Storage, or uninstall the app.
      </p>
    </LegalPage>
  );
}
