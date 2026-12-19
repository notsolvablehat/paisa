import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { createPasswordRules, PasswordStrength } from "@/components/arc/password-strength/password-strength";
import { useResetSession } from "@/hooks/use-dashboard";
import { APP_HOME } from "@/lib/site";
import { signIn, signOut, signUp } from "../data/auth-client";
import { offerToSavePassword } from "../phone-extras";
import { SERVER_URL, useApp } from "../state";
import { FooterLink, NativeScreen, OptionCard, ScreenTitle, Sheet } from "./ui";

/**
 * Log in and sign up, as full-screen forms. Rules match the website's forms (src/app/(auth)/auth-forms.tsx).
 *
 * After logging in, a sheet asks where the data should live: stay in the account (server mode) or
 * move it onto the phone. A log-in started from Storage & backup to upload the phone's data skips
 * the sheet and goes straight to the upload.
 */

const PASSWORD_MIN = 10; // matches the server (lib/auth.ts)
const rules = createPasswordRules({ minLength: PASSWORD_MIN });

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-[var(--radius-control)] border border-(--p-warnLine) bg-(--p-warnTint) px-3.5 py-2.5 text-[13px] text-(--p-warn)">
      {message}
    </div>
  );
}

export function PasswordField(props: React.ComponentProps<typeof Input>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} className="pr-11" />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute right-1.5 bottom-0 grid h-[var(--control-height-md)] w-9 place-items-center text-(--p-fg3)"
      >
        <i className={shown ? "ri-eye-off-line text-[17px]" : "ri-eye-line text-[17px]"} aria-hidden />
      </button>
    </div>
  );
}

/** Leaving log-in or sign-up: back to Storage & backup (phone mode) or the intro, cancelling any copy or upload. */
function useLeave() {
  const { mode, token, update } = useApp();
  return {
    back: mode === "local" ? "/storage" : "/welcome",
    onBack: async () => {
      // Signed in here but never finished (the sheet was dismissed): forget that session.
      if (mode !== "remote" && token) await signOut();
      await update({ pending: null });
    },
  };
}

export function SignInScreen() {
  const navigate = useNavigate();
  const resetSession = useResetSession();
  const { mode, token, pending, update } = useApp();
  const leave = useLeave();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [choice, setChoice] = useState<"account" | "phone">("account");

  if (mode === "remote" && token && !pending) return <Navigate to={APP_HOME} replace />;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const res = await signIn.email({ email, password });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Could not sign you in");
    offerToSavePassword(email, password);
    // Started from Storage & backup to upload this phone's data.
    if (pending === "upload") return void navigate("/upload", { replace: true });
    setSheet(true);
  }

  const onContinue = async () => {
    if (choice === "phone") {
      await update({ pending: "import" });
      void navigate("/import", { replace: true });
      return;
    }
    await update({ mode: "remote", pending: null });
    resetSession();
    void navigate(APP_HOME, { replace: true });
  };

  return (
    <NativeScreen
      back={leave.back}
      onBack={leave.onBack}
      footer={
        <>
          <Button type="submit" form="sign-in" size="lg" loading={busy} className="w-full">
            Log in
          </Button>
          <FooterLink onClick={() => void navigate("/sign-up", { replace: true })}>
            New to paisa? <span className="font-medium text-(--p-accent)">Create an account</span>
          </FooterLink>
        </>
      }
    >
      <ScreenTitle
        title="Welcome back"
        subtitle={pending === "upload" ? "Log in to the account this phone's data should go into." : "Log in to your paisa account."}
      />
      <form id="sign-in" onSubmit={onSubmit} className="grid gap-4 pb-6">
        <Input label="Email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        <PasswordField
          label="Password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Your password"
          maxLength={128}
        />
        {/* The reset runs on the website (it's emailed there), so this opens the browser. */}
        <a
          href={`${SERVER_URL}/forgot-password`}
          target="_blank"
          rel="noreferrer"
          className="-mt-2 justify-self-end text-sm text-(--p-fg2) underline-offset-2 hover:underline"
        >
          Forgot password?
        </a>
        <FormError message={error} />
      </form>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="You're in. Where should your data live?">
        <div role="radiogroup" className="mt-4 mb-5 grid gap-2.5">
          <OptionCard selected={choice === "account"} onSelect={() => setChoice("account")} icon="ri-cloud-line" title="Keep it in my account">
            The same data here and on the website.
          </OptionCard>
          <OptionCard selected={choice === "phone"} onSelect={() => setChoice("phone")} icon="ri-download-2-line" title="Move it to this phone">
            Copies everything here and works offline. The server copy stays as a backup until you delete it.
          </OptionCard>
        </div>
        <Button size="lg" className="w-full" onClick={() => void onContinue()}>
          Continue
        </Button>
      </Sheet>
    </NativeScreen>
  );
}

export function SignUpScreen() {
  const navigate = useNavigate();
  const resetSession = useResetSession();
  const { mode, token, pending, update } = useApp();
  const leave = useLeave();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");

  if (mode === "remote" && token && !pending) return <Navigate to={APP_HOME} replace />;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (Array.from(password).length < PASSWORD_MIN) return setError(`Use at least ${PASSWORD_MIN} characters for your password.`);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const name = String(f.get("name") ?? "").trim() || email.split("@")[0];
    const res = await signUp.email({ email, password, name });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Could not create your account");
    offerToSavePassword(email, password);
    if (pending === "upload") return void navigate("/upload", { replace: true });
    // A new account has nothing to copy: use it straight away, after asking for this month's budget.
    await update({ mode: "remote", pending: null });
    resetSession();
    void navigate("/first-budget", { replace: true });
  }

  return (
    <NativeScreen
      back={leave.back}
      onBack={leave.onBack}
      footer={
        <>
          <Button type="submit" form="sign-up" size="lg" loading={busy} className="w-full">
            Create account
          </Button>
          <p className="mt-3 text-center text-xs text-(--p-fg3)">
            By creating an account you agree to the{" "}
            <a href={`${SERVER_URL}/terms`} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              Terms
            </a>{" "}
            and{" "}
            <a href={`${SERVER_URL}/privacy`} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              Privacy Policy
            </a>
            .
          </p>
          <FooterLink onClick={() => void navigate("/sign-in", { replace: true })}>
            Already have an account? <span className="font-medium text-(--p-accent)">Log in</span>
          </FooterLink>
        </>
      }
    >
      <ScreenTitle title="Create your account" subtitle="Your data syncs with the website and stays backed up." />
      <form id="sign-up" onSubmit={onSubmit} className="grid gap-4 pb-6">
        <Input label="Your name" name="name" autoComplete="name" maxLength={60} placeholder="Your name" />
        <Input label="Email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        <PasswordStrength
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="Create a password"
          maxLength={128}
          required
          rules={rules}
          value={password}
          onValueChange={(v) => setPassword(v)}
        />
        <FormError message={error} />
      </form>
    </NativeScreen>
  );
}
