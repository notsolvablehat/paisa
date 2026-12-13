import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { useResetSession } from "@/hooks/use-dashboard";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, hasOwnData, importData, parseBackup, type PaisaBackup } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { localDb } from "../db/local";
import { signOut } from "../data/auth-client";
import { api, apiJSON } from "../data/remote";
import { useApp } from "../state";
import { Counts, Note, Screen } from "./shell";

type Step =
  | { kind: "loading" }
  | { kind: "confirm-replace"; backup: PaisaBackup }
  | { kind: "copying" }
  | { kind: "done"; backup: PaisaBackup }
  | { kind: "confirm-delete"; backup: PaisaBackup }
  | { kind: "deleting"; backup: PaisaBackup }
  | { kind: "error"; message: string };

/**
 * Copies the signed-in account onto the phone, then switches the app to phone mode. The server copy
 * stays unless the user chooses to delete it (with a warning that it works as a backup).
 */
export function ImportScreen() {
  const navigate = useNavigate();
  const update = useApp((s) => s.update);
  const mode = useApp((s) => s.mode);
  const email = useApp((s) => s.user?.email);
  const resetSession = useResetSession();
  const [step, setStep] = useState<Step>({ kind: "loading" });

  const copy = async (backup: PaisaBackup) => {
    setStep({ kind: "copying" });
    try {
      await importData(await localDb(), LOCAL_USER_ID, backup, { replace: true });
      setStep({ kind: "done", backup });
    } catch (err) {
      console.error(err);
      setStep({ kind: "error", message: "Couldn't save your data on this phone. Nothing was changed on the server." });
    }
  };

  // Once per visit (React's dev mode runs effects twice).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const backup = parseBackup(await apiJSON("/api/m/export"));
        const phoneHasData = await hasOwnData(await localDb(), LOCAL_USER_ID);
        if (phoneHasData) setStep({ kind: "confirm-replace", backup });
        else await copy(backup);
      } catch (err) {
        setStep({ kind: "error", message: (err as Error)?.message || "Couldn't download your account." });
      }
    })();
  }, []);

  /** Leave the server behind: forget the token and use the phone's copy from now on. */
  const finish = async (signOutFirst: boolean) => {
    if (signOutFirst) await signOut();
    else await update({ token: null, user: null });
    await update({ mode: "local", pending: null });
    resetSession();
    void navigate(APP_HOME, { replace: true });
  };

  const deleteServerCopy = async (backup: PaisaBackup) => {
    setStep({ kind: "deleting", backup });
    const res = await api("/api/m/delete-account", { method: "POST", body: JSON.stringify({ confirm: "delete" }) }).catch(
      () => null,
    );
    if (!res?.ok) {
      setStep({ kind: "error", message: "Couldn't delete the account on the server. Your phone copy is safe; you can delete the account later on paisa's website." });
      return;
    }
    await finish(false);
  };

  const cancel = async () => {
    // Started from Storage & backup in server mode: stay signed in and go back to the app.
    if (mode === "remote") {
      await update({ pending: null });
      void navigate(APP_HOME, { replace: true });
      return;
    }
    await signOut();
    await update({ pending: null });
    void navigate("/", { replace: true });
  };

  switch (step.kind) {
    case "loading":
    case "copying":
      return (
        <Screen title="Copying your account" subtitle="Downloading your data and saving it on this phone. This takes a few seconds.">
          <div className="flex items-center gap-3 text-sm text-(--p-fg2)">
            <i className="ri-loader-4-line animate-spin text-[18px]" aria-hidden />
            {step.kind === "loading" ? "Downloading…" : "Saving on this phone…"}
          </div>
        </Screen>
      );
    case "confirm-replace":
      return (
        <Screen title="Replace the data on this phone?" subtitle="This phone already has paisa data from before.">
          <div className="grid gap-4">
            <Note tone="warn">Copying your account replaces everything currently stored on this phone. Export a backup first if you need it.</Note>
            <Counts c={backupSummary(step.backup)} />
            <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
              <Button variant="ghost" onClick={cancel}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void copy(step.backup)}>
                Replace and copy
              </Button>
            </div>
          </div>
        </Screen>
      );
    case "done":
      return (
        <Screen
          title="Your data is on this phone"
          subtitle={`Everything from ${email ?? "your account"} was copied here. paisa now works offline.`}
        >
          <div className="grid gap-4">
            <Counts c={backupSummary(step.backup)} />
            <Note>
              The same data is still on paisa&apos;s servers. Keeping it there works as a backup, and you can always upload
              this phone&apos;s data again later.
            </Note>
            <div className="grid gap-2">
              <Button size="lg" onClick={() => void finish(true)}>Start using paisa</Button>
              <Button variant="ghost" onClick={() => setStep({ kind: "confirm-delete", backup: step.backup })}>
                Delete the copy on paisa&apos;s servers
              </Button>
            </div>
          </div>
        </Screen>
      );
    case "confirm-delete":
    case "deleting":
      return (
        <Screen title="Delete your server account?" subtitle={`This deletes ${email ?? "the account"} and all of its data from paisa's servers.`}>
          <div className="grid gap-4">
            <Note tone="warn">
              After this, your data lives only on this phone. If the phone is lost or the app is uninstalled, it&apos;s gone,
              unless you export backups. You can create an account and upload again later.
            </Note>
            <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
              <Button variant="ghost" onClick={() => setStep({ kind: "done", backup: step.backup })} disabled={step.kind === "deleting"}>
                Keep it
              </Button>
              <Button variant="danger" loading={step.kind === "deleting"} onClick={() => void deleteServerCopy(step.backup)}>
                Delete account
              </Button>
            </div>
          </div>
        </Screen>
      );
    case "error":
      return (
        <Screen title="That didn't work" subtitle={step.message}>
          <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
            <Button variant="ghost" onClick={cancel}>
              Back to start
            </Button>
            <Button onClick={() => window.location.reload()}>Try again</Button>
          </div>
        </Screen>
      );
  }
}
