import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

/** The Android app: paisa's screens bundled from mobile/dist, wrapped in a native shell. */
const config: CapacitorConfig = {
  appId: "in.mohammedyaseenagha.paisa",
  appName: "paisa",
  webDir: "mobile/dist",
  android: { path: "mobile/android" },
  plugins: {
    SplashScreen: { launchShowDuration: 600, backgroundColor: "#111210", showSpinner: false },
    LocalNotifications: { smallIcon: "ic_stat_paisa", iconColor: "#E8532F" },
    Keyboard: { resize: KeyboardResize.Native },
  },
};

export default config;
