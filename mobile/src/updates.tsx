import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { AppUpdate, AppUpdateAvailability, FlexibleUpdateInstallStatus } from "@capawesome/capacitor-app-update";
import { CapacitorUpdater } from "@capgo/capacitor-updater";
import { useEffect, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Sheet } from "./screens/ui";
import { SERVER_URL } from "./state";

/**
 * Keeps the app up to date, checking once a day (sooner after a check that failed) and from Settings › About:
 *
 * - Live updates: the app's screens (this web bundle) are published on paisa's website by
 *   scripts/release-app-update.mjs, as public/app-updates/<n>.zip plus latest.json. A newer bundle that
 *   this native build can run is downloaded quietly and switched to the next time the app goes to the
 *   background or is reopened. A bundle that fails to start is rolled back by the plugin (see notifyAppReady).
 * - Native updates: when Google Play has a newer build (new plugins, permissions, the widget…), Play's own
 *   flexible update downloads it in the background and we offer a restart once it's ready.
 */

const native = Capacitor.isNativePlatform();
const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_CHECK_KEY = "paisa.updates.lastCheck";
/** This bundle's number; 0 for the one inside the Play build before any release (vite.config.mts). */
const THIS_BUNDLE = Number(import.meta.env.VITE_APP_BUNDLE ?? 0) || 0;

type Latest = { bundle: number; url: string; checksum: string; minNative: number };

/** After a check that didn't finish (no internet, a broken download), try again on an opening this much later. */
const RETRY_MS = 15 * 60 * 1000;

/** True once a day. Until `checkDone` confirms the check finished, it only counts as a short pause. */
async function dueForCheck(): Promise<boolean> {
  const { value } = await Preferences.get({ key: LAST_CHECK_KEY });
  const last = Number(value) || 0;
  if (Date.now() - last < DAY_MS) return false;
  await Preferences.set({ key: LAST_CHECK_KEY, value: String(Date.now() - DAY_MS + RETRY_MS) });
  return true;
}
const checkDone = () => Preferences.set({ key: LAST_CHECK_KEY, value: String(Date.now()) });

/** `ready`: downloaded, starts with the next opening. `store`: it needs a newer build from Google Play first. */
export type LiveUpdate = "latest" | "ready" | "store";

/** Downloads a newer bundle of the app's screens, if there is one this build can run, for the next start. */
async function findLiveUpdate(): Promise<LiveUpdate> {
  const res = await fetch(`${SERVER_URL}/app-updates/latest.json`, { cache: "no-store" });
  if (!res.ok) throw new Error(`latest.json answered ${res.status}`);
  const latest = (await res.json()) as Latest;
  let result: LiveUpdate = "latest";
  if (latest.bundle > THIS_BUNDLE) {
    const { build } = await CapApp.getInfo();
    if (Number(build) < latest.minNative) result = "store";
    else {
      const waiting = await CapacitorUpdater.getNextBundle();
      if (waiting?.version !== String(latest.bundle)) {
        const bundle = await CapacitorUpdater.download({ version: String(latest.bundle), url: latest.url, checksum: latest.checksum });
        await CapacitorUpdater.next({ id: bundle.id });
      }
      result = "ready";
    }
  }
  await checkDone();
  return result;
}

let checking: Promise<LiveUpdate> | null = null;
/** The daily check and the button in Settings share one check, so nothing is downloaded twice. Rejects if it couldn't finish. */
export function checkLiveUpdate(): Promise<LiveUpdate> {
  checking ??= findLiveUpdate().finally(() => {
    checking = null;
  });
  return checking;
}

/** Starts the downloaded update now instead of the next time paisa goes to the background. */
export const startLiveUpdate = () => CapacitorUpdater.reload();

/** "1.0.0 (5), update 2": the Play build, then the live update running on it. */
export async function versionLabel(): Promise<string> {
  const { version, build } = await CapApp.getInfo();
  return `${version} (${build})${THIS_BUNDLE ? `, update ${THIS_BUNDLE}` : ""}`;
}

/** Starts Play's background download when it has a newer native build. Resolves true once one is downloaded. */
async function checkPlayUpdate(): Promise<boolean> {
  const info = await AppUpdate.getAppUpdateInfo();
  if (info.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) return true;
  if (info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE && info.flexibleUpdateAllowed) {
    await AppUpdate.startFlexibleUpdate(); // Play asks the person first, in its own dialog.
  }
  return false;
}

/** Lives once in the app: confirms this bundle started fine, runs the daily check, offers a restart. */
export function AppUpdates() {
  const [restart, setRestart] = useState(false);

  useEffect(() => {
    if (!native) return;
    // Within 10 s of starting, or the plugin rolls back to the previous bundle as broken.
    void CapacitorUpdater.notifyAppReady().catch(() => undefined);

    const flexible = AppUpdate.addListener("onFlexibleUpdateStateChange", ({ installStatus }) => {
      if (installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) setRestart(true);
    });
    const check = async () => {
      if (!(await dueForCheck())) return;
      // Each on its own: no network, or Play missing (a sideloaded build), only skips that one.
      await checkLiveUpdate().catch((err) => console.warn("Live update check failed", err));
      if (await checkPlayUpdate().catch(() => false)) setRestart(true);
    };
    void check();
    // An app left open for days still checks: on coming back, once the day is up.
    const resume = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) void check();
    });
    return () => {
      void flexible.then((h) => h.remove());
      void resume.then((h) => h.remove());
    };
  }, []);

  return (
    <Sheet open={restart} onClose={() => setRestart(false)} title="A new version of paisa is ready">
      <p className="mt-3 mb-6 text-[15px] text-(--p-fg2)">Restart to start using it. Your data stays as it is.</p>
      <Button size="lg" className="w-full" onClick={() => void AppUpdate.completeFlexibleUpdate()}>
        Restart now
      </Button>
      <button type="button" onClick={() => setRestart(false)} className="mt-1 block w-full py-3.5 text-center text-[15px] text-(--p-fg2)">
        Later
      </button>
    </Sheet>
  );
}
