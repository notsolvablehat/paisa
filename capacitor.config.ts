import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

/** The Android app: paisa's screens bundled from mobile/dist, wrapped in a native shell. */
const config: CapacitorConfig = {
  appId: "in.mohammedyaseenagha.paisa",
  appName: "paisa",
  webDir: "mobile/dist",
  android: { path: "mobile/android" },
  plugins: {
    SplashScreen: { launchShowDuration: 600, showSpinner: false },
    LocalNotifications: { smallIcon: "ic_stat_paisa", iconColor: "#E8532F" },
    Keyboard: { resize: KeyboardResize.Native },
    // Live updates of the app's screens, from paisa's own website (mobile/src/updates.tsx). Manual mode:
    // the app checks once a day itself. Nothing is sent to Capgo: stats and channel calls are off.
    CapacitorUpdater: { autoUpdate: false, statsUrl: "", channelUrl: "", resetWhenUpdate: true, autoDeletePrevious: true },
  },
};

export default config;
