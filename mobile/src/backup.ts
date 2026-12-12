import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { PaisaBackup } from "@/core/transfer";
import { todayISO } from "@/lib/dates";

/**
 * Hands a backup file to the user. On the phone it is written to the app's cache and opened in the
 * Android share sheet (save to Files, Drive, send to yourself). In a desktop browser it downloads.
 */
export async function shareBackup(backup: PaisaBackup) {
  const name = `paisa-backup-${todayISO()}.json`;
  const json = JSON.stringify(backup);
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: "paisa backup", text: "Your paisa data", url: uri, dialogTitle: "Save your paisa backup" });
}

/** Asks the user to pick a backup file and returns its parsed JSON (validated by the caller). */
export function pickBackupFile(): Promise<unknown | null> {
  return new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: "application/json,.json" });
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(JSON.parse(await file.text()));
      } catch {
        reject(new Error("That file isn't a paisa backup."));
      }
    };
    input.click();
  });
}
