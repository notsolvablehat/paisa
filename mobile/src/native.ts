import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { LocalNotifications } from "@capacitor/local-notifications";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import type { NavigateFunction } from "react-router";
import { APP_HOME } from "@/lib/site";
import { useUI } from "@/stores/ui";
import { useApp } from "./state";

let done = false;

/**
 * Native behaviour on Android: the back button walks back through the app (and leaves it from the
 * first screen), the status bar follows the light/dark theme, and the splash screen hides once the
 * first screen is drawn. Does nothing in a desktop browser.
 */
export async function setupNative(navigate: NavigateFunction) {
  if (done || !Capacitor.isNativePlatform()) return;
  done = true;

  await CapApp.addListener("backButton", () => {
    // An open dialog or sheet closes first, like a tap on its close button.
    const dialog = document.querySelector('[role="dialog"][data-state="open"], [role="dialog"]:not([data-state])');
    if (dialog) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    const path = window.location.pathname;
    if (path === APP_HOME || path === "/welcome" || path === "/") void CapApp.exitApp();
    // Onboarding's budget step: back means "not now", like its Skip.
    else if (path === "/first-budget") void navigate(APP_HOME, { replace: true });
    else if (window.history.length > 1) void navigate(-1);
    else void navigate(APP_HOME, { replace: true });
  });

  const syncStatusBar = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: dark ? "#111113" : "#f6f6f5" }).catch(() => undefined);
  };
  syncStatusBar();
  new MutationObserver(syncStatusBar).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Home-screen shortcuts and the widget's + button: paisa://add/spend or paisa://add/income.
  const openAdd = async (url: string | undefined) => {
    const m = url?.match(/^paisa:\/\/add\/(spend|income)/);
    if (!m) return;
    if (!useApp.getState().ready) {
      await new Promise<void>((resolve) => {
        const stop = useApp.subscribe((s) => {
          if (s.ready) {
            stop();
            resolve();
          }
        });
      });
    }
    const { mode, token } = useApp.getState();
    if (!(mode === "local" || (mode === "remote" && token))) return; // not set up yet: the intro shows
    if (window.location.pathname !== APP_HOME) void navigate(APP_HOME);
    useUI.getState().openModal(m[1] === "income" ? "Income" : "Spend");
  };
  // Tapping a reminder opens what it's about.
  await LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    const route = (notification.extra as { route?: string } | undefined)?.route;
    if (route === "add:spend") void openAdd("paisa://add/spend");
    else if (route) void navigate(route);
  });
  await CapApp.addListener("appUrlOpen", ({ url }) => void openAdd(url));
  void CapApp.getLaunchUrl().then((launch) => openAdd(launch?.url));

  await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
  await SplashScreen.hide();
}
