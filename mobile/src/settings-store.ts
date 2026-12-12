import { Preferences } from "@capacitor/preferences";
import { create } from "zustand";

/**
 * The app's own settings and its notification inbox, saved on the phone (Capacitor Preferences).
 * Nothing here goes to paisa's servers.
 */

export type Notify = {
  /** Asked once, after onboarding, whether to turn notifications on. */
  asked: boolean;
  /** The main switch; off until the person says yes. */
  on: boolean;
  daily: boolean;
  /** "HH:MM", local time. */
  dailyAt: string;
  bills: boolean;
  billsAt: string;
  budget: boolean;
  goals: boolean;
};

export type InboxItem = {
  key: string;
  title: string;
  body: string;
  /** ISO time it was (or is due to be) shown. */
  at: string;
  /** Where tapping it goes. */
  route: string;
  read: boolean;
};

/** A notification waiting to fire; it moves to the inbox once its time has passed. */
export type Scheduled = Omit<InboxItem, "read"> & { id: number };

type Saved = {
  notify: Notify;
  lock: boolean;
  inbox: InboxItem[];
  scheduled: Scheduled[];
  /** Milestones already announced: "budget80:2026-12", "goal:<id>" → highest quarter reached. */
  marks: Record<string, number>;
};

const DEFAULTS: Saved = {
  notify: { asked: false, on: false, daily: true, dailyAt: "21:00", bills: true, billsAt: "09:00", budget: true, goals: true },
  lock: false,
  inbox: [],
  scheduled: [],
  marks: {},
};

const KEY = "paisa.settings";
const INBOX_MAX = 50;

type Store = Saved & {
  loaded: boolean;
  load: () => Promise<void>;
  set: (patch: Partial<Saved>) => Promise<void>;
  setNotify: (patch: Partial<Notify>) => Promise<void>;
  /** Adds to the inbox (newest first), skipping one already there. */
  addToInbox: (items: Omit<InboxItem, "read">[]) => Promise<void>;
  markAllRead: () => Promise<void>;
};

export const useSettings = create<Store>((set, get) => {
  const save = async () => {
    const { notify, lock, inbox, scheduled, marks } = get();
    await Preferences.set({ key: KEY, value: JSON.stringify({ notify, lock, inbox, scheduled, marks }) });
  };
  return {
    ...DEFAULTS,
    loaded: false,
    load: async () => {
      if (get().loaded) return;
      const { value } = await Preferences.get({ key: KEY });
      let saved: Partial<Saved> = {};
      try {
        if (value) saved = JSON.parse(value) as Partial<Saved>;
      } catch {
        // A damaged entry starts over with the defaults.
      }
      set({ ...DEFAULTS, ...saved, notify: { ...DEFAULTS.notify, ...saved.notify }, loaded: true });
    },
    set: async (patch) => {
      set(patch);
      await save();
    },
    setNotify: async (patch) => {
      set({ notify: { ...get().notify, ...patch } });
      await save();
    },
    addToInbox: async (items) => {
      const have = new Set(get().inbox.map((i) => i.key));
      const fresh = items.filter((i) => !have.has(i.key)).map((i) => ({ ...i, read: false }));
      if (!fresh.length) return;
      const inbox = [...fresh, ...get().inbox].sort((a, b) => b.at.localeCompare(a.at)).slice(0, INBOX_MAX);
      set({ inbox });
      await save();
    },
    markAllRead: async () => {
      set({ inbox: get().inbox.map((i) => ({ ...i, read: true })) });
      await save();
    },
  };
});

export const useUnread = () => useSettings((s) => s.inbox.filter((i) => !i.read).length);
