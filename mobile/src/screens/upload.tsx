import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { useResetSession } from "@/hooks/use-dashboard";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, exportData, type PaisaBackup } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { localDb } from "../db/local";
import { signOut } from "../data/auth-client";
import { api } from "../data/remote";
import { useApp } from "../state";
import { Counts, Note, Screen } from "./shell";

type Step =
  | { kind: "working" }
  | { kind: "has-data"; backup: PaisaBackup; message: string }
  | { kind: "done"; backup: PaisaBackup }
  | { kind: "error"; message: string };

/** Uploads the phone's data into the account just signed in to, then offers to switch to server mode. */
export function UploadScreen() {
  const navigate = useNavigate();
  const update = useApp((s) => s.update);
  const email = useApp((s) => s.user?.email);
  const resetSession = useResetSession();
  const [step, setStep] = useState<Step>({ kind: "working" });

  const upload = async (backup: PaisaBackup, replace: boolean) => {
    setStep({ kind: "working" });
    try {
      const res = await api("/api/m/import", { method: "POST", body: JSON.stringify({ backup, replace }) });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && json?.ok) return setStep({ kind: "done", backup });
      if (res.status === 400 && !replace && json?.error?.includes("already has data")) {
        return setStep({ kind: "has-data", backup, message: json.error });
      }
      setStep({ kind: "error", message: json?.error ?? "The upload didn't go through. Nothing on this phone changed." });
    } catch (err) {
      setStep({ kind: "error", message: (err as Error)?.message || "The upload didn't go through." });
    }
  };

  // Once per visit (React's dev mode runs effects twice).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      let backup: PaisaBackup;
      try {
        backup = await exportData(await localDb(), LOCAL_USER_ID);
      } catch {
        return setStep({ kind: "error", message: "Couldn't read this phone's data. Nothing was uploaded." });
      }
      await upload(backup, false);
    })();
  }, []);

  const stayOnPhone = async () => {
    await signOut();
    await update({ pending: null });
    void navigate(APP_HOME, { replace: true });
  };
  const useServer = async () => {
    await update({ mode: "remote", pending: null });
    resetSession();
    void navigate(APP_HOME, { replace: true });
  };

  switch (step.kind) {
    case "working":
      return (
        <Screen title="Uploading your data" subtitle={`Copying this phone's data into ${email ?? "your account"}.`}>
          <div className="flex items-center gap-3 text-sm text-(--p-fg2)">
            <i className="ri-loader-4-line animate-spin text-[18px]" aria-hidden />
            Uploading…
          </div>
        </Screen>
      );
    case "has-data":
      return (
        <Screen title="That account already has data" subtitle={`${email ?? "The account"} isn't empty.`}>
          <div className="grid gap-4">
            <Note tone="warn">Uploading replaces everything in that account with what&apos;s on this phone. This can&apos;t be undone.</Note>
            <Counts c={backupSummary(step.backup)} />
            <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
              <Button variant="ghost" onClick={stayOnPhone}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void upload(step.backup, true)}>
                Replace and upload
              </Button>
            </div>
          </div>
        </Screen>
      );
    case "done":
      return (
        <Screen title="Uploaded" subtitle={`This phone's data is now in ${email ?? "your account"}.`}>
          <div className="grid gap-4">
            <Counts c={backupSummary(step.backup)} />
            <Note>Switch to server mode to use the account from now on, or stay in phone mode. The phone keeps its copy either way.</Note>
            <div className="grid gap-2">
              <Button onClick={useServer}>Switch to server mode</Button>
              <Button variant="ghost" onClick={stayOnPhone}>
                Stay in phone mode
              </Button>
            </div>
          </div>
        </Screen>
      );
    case "error":
      return (
        <Screen title="That didn't work" subtitle={step.message}>
          <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
            <Button variant="ghost" onClick={stayOnPhone}>
              Back to the app
            </Button>
            <Button onClick={() => window.location.reload()}>Try again</Button>
          </div>
        </Screen>
      );
  }
}
