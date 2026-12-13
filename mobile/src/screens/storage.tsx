import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { LOCAL_USER_ID } from "@/core/db";
import { backupSummary, importData, parseBackup, type PaisaBackup } from "@/core/transfer";
import { useResetSession } from "@/hooks/use-dashboard";
import { exportBackup, exportCsv, pickBackupFile, SAVE_FOLDER } from "../backup";
import { localDb } from "../db/local";
import { useApp } from "../state";
import { askToLeave, EraseConfirm } from "./leave";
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
  const [erase, setErase] = useState(false);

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

  const saveBackup = () =>
    run("export", async () => {
      const where = await exportBackup();
      setMessage({ tone: "info", text: `Backup saved to ${where}` });
    });

  const saveCsv = () =>
    run("csv", async () => {
      const where = await exportCsv();
      setMessage({ tone: "info", text: `Spreadsheet saved to ${where}. Open it with Sheets, Excel or any spreadsheet app.` });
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

  if (erase) {
    return (
      <Screen title="Erase everything on this phone?" subtitle="For when you're done with paisa, or handing the phone on." onBack={() => setErase(false)}>
        <EraseConfirm
          onCancel={() => setErase(false)}
          onErased={async () => {
            await update({ mode: null, pending: null });
            resetSession();
            void navigate("/welcome", { replace: true });
          }}
        />
      </Screen>
    );
  }

  if (restore) {
    return (
      // Same route as Storage & backup, so the back arrow closes this step instead of navigating.
      <Screen
        title="Restore this backup?"
        subtitle={`Made on ${new Date(restore.exportedAt).toLocaleString("en-IN")}.`}
        onBack={() => setRestore(null)}
      >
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
      back={-1}
    >
      <div className="grid gap-3">
        <Choice icon="ri-download-2-line" title="Export a backup" onClick={saveBackup} disabled={busy != null}>
          Save a file with all your data to {SAVE_FOLDER === "Documents" ? "this phone's Documents folder" : "your Downloads folder"}.
          Restore can read it back.
        </Choice>
        <Choice icon="ri-file-excel-2-line" title="Export spends as CSV" onClick={saveCsv} disabled={busy != null}>
          Spends and income as a spreadsheet (date, type, category, note, amount in ₹), saved to {SAVE_FOLDER}.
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
            <Choice icon="ri-delete-bin-6-line" title="Erase everything on this phone" disabled={busy != null} onClick={() => setErase(true)}>
              Delete all of paisa&apos;s data here and start over. You can export a backup first.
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
              onClick={askToLeave}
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
