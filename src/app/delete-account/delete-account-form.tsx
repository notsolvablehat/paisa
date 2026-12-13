"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { authClient } from "@/lib/auth-client";

/** "Want a copy first?": a download link when signed in (website accounts), the app's steps otherwise. */
export function ExportFirst() {
  const { data: session, isPending } = authClient.useSession();
  const app = <>In the Android app, Settings › Storage &amp; backup › Export a backup saves everything to a file.</>;
  if (isPending || !session) {
    return (
      <p>
        Want a copy first? On the website, log in and choose Download my data from the menu under your picture.{" "}
        {app}
      </p>
    );
  }
  return (
    <p>
      Want a copy first?{" "}
      <a href="/api/export" download>
        Download your data
      </a>{" "}
      as a backup file (it can be restored in the Android app). {app}
    </p>
  );
}

/** Signed in: a password and a button. Signed out: a link to log in first. */
export function DeleteAccountForm() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return <p role="status"><strong>Your account has been deleted.</strong> Thanks for trying paisa.</p>;
  }
  if (isPending) return <p>Checking whether you&apos;re logged in…</p>;
  if (!session) {
    return (
      <p>
        <Link href="/sign-in">Log in</Link>, then open the menu under your picture and choose Delete account,
        or come back to this page.
      </p>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.deleteUser({ password });
    setBusy(false);
    if (err) {
      setError(err.code === "INVALID_PASSWORD" ? "That password isn't right." : (err.message ?? "Couldn't delete the account. Try again."));
      return;
    }
    setDone(true);
    router.refresh();
  };

  return (
    <form onSubmit={onSubmit} className="grid max-w-[420px] gap-4">
      <p className="m-0">
        You&apos;re logged in as <strong>{session.user.email}</strong>. Enter your password to delete this account.
      </p>
      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={error ?? undefined}
      />
      <div>
        <Button type="submit" variant="danger" loading={busy} disabled={!password}>
          Delete my account
        </Button>
      </div>
    </form>
  );
}
