import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import type { PaisaBackup } from "@/core/transfer";
import { todayISO } from "@/lib/dates";

/**
 * Saves a backup as a file and returns where it went, to tell the user. On the phone it goes in the
 * shared Documents folder, where the Files app (and Restore) can find it. In a desktop browser it downloads.
 */
export async function saveBackup(backup: PaisaBackup): Promise<string> {
  const time = new Date().toTimeString().slice(0, 5).replace(":", "");
  const name = `paisa-backup-${todayISO()}-${time}.json`;
  const json = JSON.stringify(backup);
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    return `Downloads › ${name}`;
  }
  // Android 10 and older ask for storage permission; newer versions need none for the app's own files.
  const perm = await Filesystem.requestPermissions().catch(() => null);
  if (perm && perm.publicStorage === "denied") {
    throw new Error("paisa needs permission to save files. Allow it in Settings › Apps › paisa › Permissions.");
  }
  await Filesystem.writeFile({ path: name, data: json, directory: Directory.Documents, encoding: Encoding.UTF8 });
  return `Documents › ${name}`;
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
