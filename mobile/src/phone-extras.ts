import { Capacitor, registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { stopAll } from "./notifications/schedule";

/**
 * What the app leaves outside its screens: the home-screen widget's number and the reminders handed
 * to Android. Leaving an account (signing out, a revoked session, deleting it) clears both, so a
 * deleted or signed-out account's bills and balance don't keep showing. The next overview redraws them.
 */

/** Redraws the home-screen widget (android WidgetBridgePlugin.java). */
export const WidgetBridge = registerPlugin<{ refresh: () => Promise<void> }>("WidgetBridge");

/** Where the widget reads its number (SafeToSpendWidget.java). */
export const WIDGET_KEY = "paisa.widget";

export async function clearPhoneExtras() {
  await stopAll().catch(() => undefined);
  if (!Capacitor.isNativePlatform()) return;
  await Preferences.remove({ key: WIDGET_KEY })
    .then(() => WidgetBridge.refresh())
    .catch(() => undefined);
}
