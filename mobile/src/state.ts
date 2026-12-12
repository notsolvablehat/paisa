import { Preferences } from "@capacitor/preferences";
import { create } from "zustand";

/**
 * Where this phone keeps its data, and the login for server mode. Saved with Capacitor Preferences
 * (Android SharedPreferences; localStorage when the app runs in a desktop browser for testing).
 *
 * - `local`: everything lives in the PGlite database on the phone; there is no login.
 * - `remote`: the paisa servers hold the data; `token` is the bearer token from signing in.
 *
 * `pending` says what a sign-in is for when it isn't simply server mode: copying the account onto
 * the phone (`import`) or uploading the phone's data into it (`upload`).
 */
export type Mode = "local" | "remote";
export type Pending = "import" | "upload" | null;
export type AppUser = { name: string; email: string };

type Saved = { mode: Mode | null; token: string | null; user: AppUser | null; pending: Pending };
type AppState = Saved & {
  ready: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<Saved>) => Promise<void>;
};

const KEY = "paisa.app";
const EMPTY: Saved = { mode: null, token: null, user: null, pending: null };

export const useApp = create<AppState>((set, get) => ({
  ...EMPTY,
  ready: false,
  hydrate: async () => {
    const { value } = await Preferences.get({ key: KEY });
    let saved = EMPTY;
    try {
      if (value) saved = { ...EMPTY, ...(JSON.parse(value) as Partial<Saved>) };
    } catch {
      // A damaged entry is treated as a fresh install.
    }
    set({ ...saved, ready: true });
  },
  update: async (patch) => {
    set(patch);
    const { mode, token, user, pending } = get();
    await Preferences.set({ key: KEY, value: JSON.stringify({ mode, token, user, pending }) });
  },
}));

/** Read outside React (data layer). */
export const appState = () => useApp.getState();

/** The paisa server the app talks to in server mode. Override with VITE_SERVER_URL for testing. */
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? "https://paisa.mohammedyaseenagha.in").replace(/\/$/, "");

/** Shown in the avatar menu in phone mode, where there is no account. */
export const LOCAL_USER: AppUser = { name: "You", email: "Data on this phone" };
