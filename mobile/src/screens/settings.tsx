import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { useResetSession } from "@/hooks/use-dashboard";
import { deleteAccount } from "../data/auth-client";
import { verify } from "../lock";
import { askPermission, sendTestNotification, stopAll } from "../notifications/schedule";
import { useSettings } from "../settings-store";
import { SERVER_URL, useApp } from "../state";
import { checkLiveUpdate, startLiveUpdate, versionLabel } from "../updates";
import { PasswordField } from "./auth";
import { Note } from "./shell";
import { NativeScreen, ScreenTitle, Section, Sheet, SwitchRow } from "./ui";

/**
 * Deleting the paisa account (Google Play requires it in the app). Only shown while signed in.
 * In server mode the app then starts over at the intro; in phone mode the phone's data stays.
 */
function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const navigate = useNavigate();
  const resetSession = useResetSession();
  const { mode, user, update } = useApp();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setPassword("");
    setError(null);
  };
  const onDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await deleteAccount(password);
    setBusy(false);
    if (err) return setError(err);
    close();
    if (mode === "remote") {
      await update({ mode: null, pending: null });
      resetSession();
      void navigate("/welcome", { replace: true });
    } else {
      onDeleted();
    }
  };

  if (!user) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-4 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-(--p-warn)">Delete account</span>
          <span className="mt-0.5 block truncate text-[13px] text-(--p-fg3)">{user.email}</span>
        </span>
        <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
      </button>
      <Sheet open={open} onClose={close} title="Delete your account?">
        <form onSubmit={onDelete} className="grid gap-4 pt-2 pb-6">
          <p className="text-[15px] leading-relaxed text-(--p-fg2)">
            This deletes {user.email} and everything in it from paisa&apos;s servers. It can&apos;t be undone.
            {mode === "local" ? " The data on this phone stays." : " Export a backup first if you want a copy."}
          </p>
          <PasswordField label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <Note tone="warn">{error}</Note>}
          <Button type="submit" variant="danger" size="lg" loading={busy} disabled={!password} className="w-full">
            Delete my account
          </Button>
        </form>
      </Sheet>
    </>
  );
}

/** The version, and a check for a live update without waiting for the daily one. */
function Updates() {
  const [version, setVersion] = useState("");
  const [state, setState] = useState<"idle" | "checking" | "latest" | "ready" | "store" | "failed">("idle");
  useEffect(() => {
    void versionLabel().then(setVersion, () => undefined);
  }, []);
  const check = async () => {
    setState("checking");
    setState(await checkLiveUpdate().catch(() => "failed" as const));
  };
  const note = {
    idle: null,
    checking: null,
    latest: "You have the latest version.",
    ready: "The update is ready. Restart to use it, or it starts by itself the next time you leave paisa.",
    store: "The new version is on Google Play. Update paisa there first.",
    failed: "Couldn't get the update. Check your internet connection and try again.",
  }[state];
  return (
    <div className="grid gap-2.5 py-3.5">
      <div className="flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">Check for updates</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-(--p-fg3)">{version ? `Version ${version}` : "paisa also checks once a day."}</span>
        </span>
        {state === "ready" ? (
          <Button size="sm" onClick={() => void startLiveUpdate().catch(() => setState("failed"))}>
            Restart
          </Button>
        ) : (
          <Button size="sm" variant="secondary" loading={state === "checking"} onClick={() => void check()}>
            Check
          </Button>
        )}
      </div>
      {note && (
        <div role="status">
          <Note tone={state === "failed" ? "warn" : "info"}>{note}</Note>
        </div>
      )}
    </div>
  );
}

/** Settings: notifications, app lock, Storage & backup, updates, and deleting the account. */
export function SettingsScreen() {
  const navigate = useNavigate();
  const { notify, setNotify, lock, set } = useSettings();
  const token = useApp((s) => s.token);
  const [message, setMessage] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const warn = (text: string) => setMessage({ tone: "warn", text });
  const [test, setTest] = useState<{ busy: boolean; note: { tone: "info" | "warn"; text: string } | null }>({ busy: false, note: null });

  const sendTest = async () => {
    setTest({ busy: true, note: null });
    const r = await sendTestNotification(5).catch(() => "failed" as const);
    const note: { tone: "info" | "warn"; text: string } =
      r === "sent"
        ? {
            tone: "info",
            text: notify.on
              ? "On its way in 5 seconds. Lock the phone or leave paisa to see it arrive."
              : "On its way in 5 seconds. Lock the phone or leave paisa to see it. paisa's own reminders stay off until you turn on Allow notifications.",
          }
        : r === "blocked"
          ? { tone: "warn", text: "Android blocks notifications from paisa. Allow them in Settings › Apps › paisa › Notifications, then try again." }
          : r === "unsupported"
            ? { tone: "info", text: "Test notifications work in the Android app." }
            : { tone: "warn", text: "Couldn't send the test. Try again." };
    setTest({ busy: false, note });
  };

  const setOn = async (on: boolean) => {
    setMessage(null);
    if (!on) {
      await setNotify({ on: false, asked: true });
      await stopAll();
      return;
    }
    const granted = await askPermission();
    await setNotify({ on: granted, asked: true });
    if (!granted) warn("Android blocked notifications for paisa. Allow them in Settings › Apps › paisa › Notifications.");
  };

  const setLock = async (on: boolean) => {
    setMessage(null);
    // Turning the lock on (or off) needs a successful unlock, so nobody else can change it.
    const r = await verify(on ? "Confirm it's you to turn on the app lock." : "Confirm it's you to turn off the app lock.");
    if (r.ok) await set({ lock: on });
    else warn(r.message);
  };

  const time = (value: string, onChange: (v: string) => void, label: string) => (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className="h-10 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface) px-3 text-[15px] text-(--p-ink)"
    />
  );

  return (
    <NativeScreen back={-1}>
      <ScreenTitle title="Settings" />
      {message && (
        <div className="mb-5">
          <Note tone={message.tone}>{message.text}</Note>
        </div>
      )}

      <Section title="Notifications">
        <SwitchRow title="Allow notifications" detail="Worked out on this phone from your own data." checked={notify.on} onChange={(v) => void setOn(v)} />
        <div className="grid gap-2.5 py-3.5">
          <div className="flex items-center gap-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Send a test notification</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-(--p-fg3)">Arrives in 5 seconds, so you can see how it looks.</span>
            </span>
            <Button size="sm" variant="secondary" loading={test.busy} onClick={() => void sendTest()}>
              Send
            </Button>
          </div>
          {test.note && <Note tone={test.note.tone}>{test.note.text}</Note>}
        </div>
        <SwitchRow
          title="Daily reminder to log spends"
          detail="Every evening: a nudge if nothing is logged, a check for anything more if it is."
          checked={notify.daily}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ daily: v })}
        />
        {notify.on && notify.daily && (
          <div className="flex items-center justify-between py-3">
            <span className="text-[15px] text-(--p-fg2)">Remind me at</span>
            {time(notify.dailyAt, (v) => void setNotify({ dailyAt: v }), "Daily reminder time")}
          </div>
        )}
        <SwitchRow
          title="Bills due"
          detail="The day before and on the day."
          checked={notify.bills}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ bills: v })}
        />
        {notify.on && notify.bills && (
          <div className="flex items-center justify-between py-3">
            <span className="text-[15px] text-(--p-fg2)">Remind me at</span>
            {time(notify.billsAt, (v) => void setNotify({ billsAt: v }), "Bill reminder time")}
          </div>
        )}
        <SwitchRow
          title="Budget warnings"
          detail="At 80% of the month's budget, and if you go over."
          checked={notify.budget}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ budget: v })}
        />
        <SwitchRow
          title="Goal milestones"
          detail="At 25%, 50%, 75% and fully funded."
          checked={notify.goals}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ goals: v })}
        />
      </Section>

      <Section title="Security">
        <SwitchRow
          title="App lock"
          detail="Fingerprint, face or your screen lock when paisa opens."
          checked={lock}
          onChange={(v) => void setLock(v)}
        />
      </Section>

      <Section title="Data">
        <button type="button" onClick={() => void navigate("/storage")} className="flex w-full items-center gap-4 py-3.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Storage &amp; backup</span>
            <span className="mt-0.5 block text-[13px] text-(--p-fg3)">Where your data lives, export and restore.</span>
          </span>
          <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
        </button>
      </Section>

      <Section title="Help">
        <button type="button" onClick={() => void navigate("/help")} className="flex w-full items-center gap-4 py-3.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Help</span>
            <span className="mt-0.5 block text-[13px] text-(--p-fg3)">How safe to spend works, budgets, goals, backups.</span>
          </span>
          <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
        </button>
        <button type="button" onClick={() => void navigate("/contact")} className="flex w-full items-center gap-4 py-3.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Contact the developer</span>
            <span className="mt-0.5 block text-[13px] text-(--p-fg3)">Questions, ideas, or something broken.</span>
          </span>
          <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
        </button>
      </Section>

      {Capacitor.isNativePlatform() && (
        <Section title="About">
          <Updates />
        </Section>
      )}

      {token && (
        <Section title="Account">
          <DeleteAccount onDeleted={() => setMessage({ tone: "info", text: "Your paisa account is deleted. The data on this phone is still here." })} />
        </Section>
      )}

      <p className="mt-8 text-center text-[13px] text-(--p-fg3)">
        <a href={`${SERVER_URL}/privacy`} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          Privacy policy
        </a>
      </p>
    </NativeScreen>
  );
}
