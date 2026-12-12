import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, exportData, importData, parseBackup, type PaisaBackup } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { useResetSession } from "@/hooks/use-dashboard";
import { pickBackupFile, saveBackup } from "../backup";
import { localDb } from "../db/local";
import { signOut } from "../data/auth-client";
import { apiJSON } from "../data/remote";
import { useApp } from "../state";
import { Choice, Counts, Note, Screen } from "./shell";

/** Storage & backup: which mode the app is in, backups, and moving data between the phone and an account. */
export function StorageScreen() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const resetSession = useResetSession();
  const { mode, user, update } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const [restore, setRestore] = useState<PaisaBackup | null>(null);

  const run = async (key: string, fn: () => Promise<void>) => {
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

  const exportBackup = () =>
    run("export", async () => {
      const backup = mode === "local" ? await exportData(await localDb(), LOCAL_USER_ID) : parseBackup(await apiJSON("/api/m/export"));
      const where = await saveBackup(backup);
      setMessage({ tone: "info", text: `Backup saved to ${where}` });
    });

  const chooseRestore = () =>
    run("restore", async () => {
      const raw = await pickBackupFile();
      if (raw) setRestore(parseBackup(raw));
    });

  const confirmRestore = (backup: PaisaBackup) =>
    run("restore", async () => {
      await importData(await localDb(), LOCAL_USER_ID, backup, { replace: true });
      setRestore(null);
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      setMessage({ tone: "info", text: "Backup restored." });
    });

  if (restore) {
    return (
      <Screen title="Restore this backup?" subtitle={`Made on ${new Date(restore.exportedAt).toLocaleString("en-IN")}.`} back="/storage">
        <div className="grid gap-4">
          <Note tone="warn">Restoring replaces everything on this phone with the backup. This can&apos;t be undone.</Note>
          <Counts c={backupSummary(restore)} />
          <div className="mt-2 flex flex-col-reverse gap-2 [&>button]:w-full">
            <Button variant="ghost" onClick={() => setRestore(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy === "restore"} onClick={() => void confirmRestore(restore)}>
              Replace and restore
            </Button>
          </div>
        </div>
      </Screen>
    );
  }

  const local = mode === "local";
  return (
    <Screen
      title="Storage & backup"
      subtitle={
        local
          ? "Your data is kept only on this phone."
          : `Your data is on paisa's servers${user ? `, in ${user.email}` : ""}.`
      }
      back={APP_HOME}
    >
      <div className="grid gap-3">
        <Choice icon="ri-download-2-line" title="Export a backup" onClick={exportBackup} disabled={busy != null}>
          Save a file with all your data to this phone&apos;s Documents folder.
        </Choice>
        {local ? (
          <>
            <Choice icon="ri-history-line" title="Restore from a backup" onClick={chooseRestore} disabled={busy != null}>
              Replace this phone&apos;s data with a backup file.
            </Choice>
            <Choice
              icon="ri-upload-cloud-2-line"
              title="Upload to a paisa account"
              disabled={busy != null}
              onClick={async () => {
                await update({ pending: "upload" });
                void navigate("/sign-in");
              }}
            >
              Sign in or create an account and copy this phone&apos;s data into it.
            </Choice>
          </>
        ) : (
          <>
            <Choice
              icon="ri-download-cloud-2-line"
              title="Keep my data on this phone instead"
              disabled={busy != null}
              onClick={async () => {
                await update({ pending: "import" });
                void navigate("/import");
              }}
            >
              Copy your account onto this phone and switch to phone mode. The server copy stays unless you delete it.
            </Choice>
            <Choice
              icon="ri-logout-box-r-line"
              title="Sign out"
              disabled={busy != null}
              onClick={async () => {
                await signOut();
                await update({ mode: null, pending: null });
                resetSession();
                void navigate("/welcome", { replace: true });
              }}
            >
              Go back to choosing where to keep your data.
            </Choice>
          </>
        )}
        {message && <Note tone={message.tone}>{message.text}</Note>}
      </div>
    </Screen>
  );
}
