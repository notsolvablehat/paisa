import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { create } from "zustand";
import { Button } from "@/components/arc/button/button";
import { useResetSession } from "@/hooks/use-dashboard";
import { exportBackup, SAVE_FOLDER } from "../backup";
import { signOut } from "../data/auth-client";
import { clearLocalData } from "../db/local";
import { clearPhoneExtras } from "../phone-extras";
import { useSettings } from "../settings-store";
import { useApp } from "../state";
import { Note } from "./shell";
import { Sheet } from "./ui";

/**
 * Leaving: the avatar menu's "Sign out" asks first. In phone mode there's no account, so "signing out"
 * only goes back to the start and every spend stays on the phone, readable by anyone who opens the
 * app and picks phone mode again. The sheet says that plainly and offers to erase it all instead.
 * Erasing (also in Storage & backup) asks once more and offers a backup first.
 *
 * The sheet does the leaving itself (sign out if there's an account, back to the intro), so callers
 * only open it.
 */

const useAsk = create<{ open: boolean }>(() => ({ open: false }));

/** Opens the sign-out sheet. */
export function askToLeave() {
  useAsk.setState({ open: true });
}

/**
 * Wipes phone mode completely: the database (back to a fresh one with default categories), the
 * reminders handed to Android and the widget's number, and the Alerts inbox. The app's switches
 * (notifications, app lock) stay as they were. The caller goes back to the intro.
 */
export async function eraseThisPhone() {
  await clearLocalData();
  await clearPhoneExtras();
  await useSettings.getState().clearAlerts();
}

/** The second step: are you sure, with a backup offered first. */
export function EraseConfirm({ onCancel, onErased }: { onCancel: () => void; onErased: () => void | Promise<void> }) {
  const [busy, setBusy] = useState<"export" | "erase" | null>(null);
  const [message, setMessage] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const [saved, setSaved] = useState(false);

  const run = async (key: "export" | "erase", fn: () => Promise<void>) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ tone: "warn", text: (err as Error)?.message || "Something went wrong." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4 pt-3">
      <p className="text-[15px] leading-relaxed text-(--p-fg2)">
        This deletes every spend, income, reminder, goal and budget kept on this phone, and its alerts. paisa then starts
        over at the intro. It can&apos;t be undone.
      </p>
      {message && <Note tone={message.tone}>{message.text}</Note>}
      <div className="grid gap-2 pt-1">
        <Button
          variant={saved ? "ghost" : "secondary"}
          size="lg"
          className="w-full"
          disabled={busy != null}
          loading={busy === "export"}
          onClick={() =>
            void run("export", async () => {
              const where = await exportBackup();
              setSaved(true);
              setMessage({ tone: "info", text: `Backup saved to ${where}` });
            })
          }
        >
          <i className="ri-download-2-line text-[17px]" aria-hidden />
          {saved ? "Export another backup" : "Export a backup first"}
        </Button>
        <Button
          variant="danger"
          size="lg"
          className="w-full"
          disabled={busy != null}
          loading={busy === "erase"}
          onClick={() =>
            void run("erase", async () => {
              await eraseThisPhone();
              await onErased();
            })
          }
        >
          Erase everything on this phone
        </Button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy != null}
          className="block w-full py-3 text-center text-[15px] text-(--p-fg2) disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
      <p className="-mt-2 text-center text-xs text-(--p-fg3)">Backups are saved to {SAVE_FOLDER}.</p>
    </div>
  );
}

/** The sheet behind "Sign out"; mounted once (App.tsx), opened by askToLeave(). */
export function LeaveSheet() {
  const open = useAsk((s) => s.open);
  const { mode, user, update } = useApp();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const resetSession = useResetSession();
  const [step, setStep] = useState<"ask" | "erase">("ask");
  const [busy, setBusy] = useState(false);

  const close = () => {
    useAsk.setState({ open: false });
    setStep("ask");
  };
  /** Back to the intro: signed out of the account, or out of phone mode (its data stays unless erased). */
  const leave = async () => {
    setBusy(true);
    try {
      if (mode !== "local") await signOut();
      await update({ mode: null, pending: null });
      resetSession();
      void navigate("/welcome", { replace: true });
    } finally {
      setBusy(false);
      close();
    }
  };
  const answer = (c: "start" | "cancel") => (c === "cancel" ? close() : void leave());

  const local = mode === "local";
  const title = !local ? "Sign out of paisa?" : step === "erase" ? "Erase everything on this phone?" : "Go back to the start?";
  return (
    <Sheet open={open} onClose={() => answer("cancel")} title={title}>
      {!local ? (
        <div className="grid gap-4 pt-3">
          <p className="text-[15px] leading-relaxed text-(--p-fg2)">
            Your data stays in your account{user?.email ? ` (${user.email})` : ""}. Log in again with your password to see it
            here. Reminders on this phone stop until then.
          </p>
          <div className="grid gap-2 pt-1">
            <Button size="lg" className="w-full" loading={busy} onClick={() => answer("start")}>
              Sign out
            </Button>
            <button type="button" onClick={() => answer("cancel")} className="block w-full py-3 text-center text-[15px] text-(--p-fg2)">
              Cancel
            </button>
          </div>
        </div>
      ) : step === "erase" ? (
        <EraseConfirm
          onCancel={() => setStep("ask")}
          onErased={async () => {
            await qc.cancelQueries();
            await leave();
          }}
        />
      ) : (
        <div className="grid gap-4 pt-3">
          <p className="text-[15px] leading-relaxed text-(--p-fg2)">
            There&apos;s no account to sign out of: your data is kept on this phone, and it stays here. Anyone who opens paisa
            on this phone can choose &ldquo;Just on this phone&rdquo; and see it.
          </p>
          <p className="text-[13px] leading-normal text-(--p-fg3)">
            To keep it private, turn on App lock in Settings. To remove it, erase everything.
          </p>
          <div className="grid gap-2 pt-1">
            <Button variant="secondary" size="lg" className="w-full" loading={busy} onClick={() => answer("start")}>
              Go to start
            </Button>
            <Button variant="danger" size="lg" className="w-full" onClick={() => setStep("erase")}>
              Erase everything on this phone
            </Button>
            <button type="button" onClick={() => answer("cancel")} className="block w-full py-3 text-center text-[15px] text-(--p-fg2)">
              Cancel
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
