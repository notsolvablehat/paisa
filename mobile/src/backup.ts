import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LOCAL_USER_ID } from "@/core/db";
import { exportData, parseBackup, type PaisaBackup } from "@/core/transfer";
import { todayISO } from "@/lib/dates";
import { localDb } from "./db/local";
import { apiJSON } from "./data/remote";
import { appState } from "./state";

/**
 * Backups and spreadsheet exports, saved as files. On the phone they go in the shared Documents
 * folder, where the Files app (and Restore) can find them. In a desktop browser they download.
 */

const native = Capacitor.isNativePlatform();

/** Where exported files end up, as the person would look for it. Shown before and after exporting. */
export const SAVE_FOLDER = native ? "Documents" : "Downloads";

const stamp = () => `${todayISO()}-${new Date().toTimeString().slice(0, 5).replace(":", "")}`;

/** Saves a text file and returns where it went ("Documents › name"), to tell the person. */
async function saveFile(name: string, text: string, type: string): Promise<string> {
  if (!native) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    return `${SAVE_FOLDER} › ${name}`;
  }
  // Android 10 and older ask for storage permission; newer versions need none for the app's own files.
  const perm = await Filesystem.requestPermissions().catch(() => null);
  if (perm && perm.publicStorage === "denied") {
    throw new Error("paisa needs permission to save files. Allow it in Settings › Apps › paisa › Permissions.");
  }
  await Filesystem.writeFile({ path: name, data: text, directory: Directory.Documents, encoding: Encoding.UTF8 });
  return `${SAVE_FOLDER} › ${name}`;
}

/** Everything, from the phone's database or the account, as a paisa backup. */
async function currentBackup(): Promise<PaisaBackup> {
  return appState().mode === "local" ? exportData(await localDb(), LOCAL_USER_ID) : parseBackup(await apiJSON("/api/m/export"));
}

/** Saves a backup of everything and returns where it went. */
export async function exportBackup(): Promise<string> {
  const backup = await currentBackup();
  return saveFile(`paisa-backup-${stamp()}.json`, JSON.stringify(backup), "application/json");
}

/** One CSV cell: quoted when it needs to be, and never read as a formula by a spreadsheet. */
function cell(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Paise → rupees with two decimals, no commas or ₹ ("1250.50"), so spreadsheets read it as a number. */
const rupees = (paise: unknown) => (Number(paise) / 100).toFixed(2);

/**
 * Spends and income as one table: Date, Type (Spend / Income), Category (or income source), Note,
 * Amount in rupees. Newest first. Spends of a paid bill say so in the note.
 */
export function ledgerCsv(backup: PaisaBackup): string {
  const { categories, transactions, incomes, bills } = backup.data;
  const catName = new Map(categories.map((c) => [String(c.id), String(c.name ?? "")]));
  const billName = new Map(bills.map((b) => [String(b.id), String(b.name ?? "")]));
  type Line = { date: string; type: "Spend" | "Income"; category: string; note: string; amount: string };
  const lines: Line[] = [
    ...transactions.map((t) => {
      const note = String(t.note ?? "");
      const bill = t.billId ? billName.get(String(t.billId)) : undefined;
      return {
        date: String(t.occurredOn),
        type: "Spend" as const,
        category: catName.get(String(t.categoryId)) ?? "",
        note: note || (bill ? `Bill: ${bill}` : ""),
        amount: rupees(t.amount),
      };
    }),
    ...incomes.map((i) => ({
      date: String(i.receivedOn),
      type: "Income" as const,
      category: String(i.source ?? ""),
      note: String(i.note ?? ""),
      amount: rupees(i.amount),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const rows = [
    ["Date", "Type", "Category", "Note", "Amount (₹)"],
    ...lines.map((l) => [l.date, l.type, l.category, l.note, l.amount]),
  ];
  // A byte-order mark so Excel reads ₹ and other non-English text as UTF-8; CRLF as RFC 4180 asks.
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Saves spends and income as a CSV that opens in a spreadsheet, and returns where it went. */
export async function exportCsv(): Promise<string> {
  return saveFile(`paisa-spends-${stamp()}.csv`, ledgerCsv(await currentBackup()), "text/csv");
}

/** Asks the user to pick a backup file and returns its parsed JSON (validated by the caller). */
export function pickBackupFile(): Promise<unknown | null> {
  return new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), { type: "file", accept: "application/json,.json" });
    // Closing the picker without choosing: settle, or Storage & backup stays busy with every option disabled.
    input.oncancel = () => resolve(null);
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
