import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import type { NavigateFunction } from "react-router";
import { APP_HOME } from "@/lib/site";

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

  await Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
  await SplashScreen.hide();
}
