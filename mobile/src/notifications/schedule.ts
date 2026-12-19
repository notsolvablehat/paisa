import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { addDays, MONTHS_LONG, parseISO } from "@/lib/dates";
import type { Summary } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import type { DashboardData } from "@/lib/types";
import { useSettings, type InboxItem, type Scheduled } from "../settings-store";

/**
 * Works out the reminders from the person's own data and hands them to Android, all on the phone:
 *
 * - a nudge to log spends at a set time each day: "spent anything?" when nothing is logged yet,
 *   "anything more since?" once something is,
 * - bills, the day before and on the day they're due,
 * - when 80% of the month's budget is used, and again when it's all used (each once a month),
 * - when a goal reaches 25%, 50%, 75% and 100%.
 *
 * It runs whenever the overview's data changes, so a paid bill or a logged spend updates the plan.
 * Fired reminders are copied into the in-app inbox.
 */

const native = Capacitor.isNativePlatform();
const at = (dayISO: string, hhmm: string) => new Date(`${dayISO}T${hhmm}:00`);

type Item = Omit<InboxItem, "read">;

/** Picks one of a few wordings by date, so the nightly nudge doesn't read the same every evening. */
const byDay = <T,>(day: string, options: readonly T[]) => options[parseISO(day).d % options.length];

/** The evening nudge when nothing was logged today: a light check, not a telling-off. */
export const dailyNothing = (day: string) =>
  byDay(day, [
    { title: "Spent anything today?", body: "Nothing logged yet. A quiet day, or did a spend sneak past you?" },
    { title: "Quick check-in 👋", body: "Did today cost you anything? Log it before it slips your mind." },
    { title: "Your wallet's been quiet today", body: "No spends logged. Really nothing, or did one get away?" },
  ]);

/** The evening nudge when something was logged today: anything more since? */
export const dailyLogged = (day: string, total: number) => {
  const amount = formatINR(total);
  return byDay(day, [
    { title: "Anything more since?", body: `You've logged ${amount} today. Spent anything after that?` },
    { title: `Still ${amount} today?`, body: "If anything else went out since your last log, add it now." },
    { title: "One last look at today", body: `${amount} logged so far. Missed a chai or an auto ride?` },
  ]);
};

function plan(data: DashboardData, s: Summary, now: Date) {
  const { notify, marks } = useSettings.getState();
  const later: Item[] = [];
  const nowItems: Item[] = [];
  const newMarks = { ...marks };
  const today = data.today;

  if (notify.daily) {
    // What the person logged today themselves (a ticked bill isn't a spend they logged).
    const logged = data.transactions.filter((t) => t.date === today && !t.billId);
    const loggedTotal = logged.reduce((a, t) => a + t.amount, 0);
    for (let d = 0; d < 7; d++) {
      const day = addDays(today, d);
      const when = at(day, notify.dailyAt);
      if (when <= now) continue;
      // Later days are planned as "nothing logged yet"; opening the app re-plans today from what's there.
      const msg = d === 0 && logged.length > 0 ? dailyLogged(day, loggedTotal) : dailyNothing(day);
      later.push({ key: `daily:${day}`, ...msg, at: when.toISOString(), route: "add:spend" });
    }
  }

  if (notify.bills) {
    const soon = addDays(today, 35);
    for (const b of data.bills) {
      if (b.paid || b.dueOn < today || b.dueOn > soon) continue;
      const amount = formatINR(b.amount);
      const before = at(addDays(b.dueOn, -1), notify.billsAt);
      const onDay = at(b.dueOn, notify.billsAt);
      if (before > now)
        later.push({ key: `bill:${b.id}:before`, title: `${b.name} is due tomorrow`, body: `${amount}. Mark it paid once it's done.`, at: before.toISOString(), route: "/reminders" });
      if (onDay > now)
        later.push({ key: `bill:${b.id}:due`, title: `${b.name} is due today`, body: `${amount}. Mark it paid once it's done.`, at: onDay.toISOString(), route: "/reminders" });
    }
  }

  // Budget: one alert at 80% and one when it's all used, saying how far it really is ("114%",
  // "₹4,300 over"). Crossing both at once (a big spend) gives only the higher one.
  const budget = data.settings.monthlyBudget;
  // Whole percent from integer paise (1140000 / 1000000 is 114, where 1.14 * 100 floors to 113).
  const pct = budget > 0 ? Math.floor((s.spent * 100) / budget) : 0;
  const monthName = MONTHS_LONG[parseISO(data.month).m - 1];
  const nearKey = `budget80:${data.month}`;
  const overKey = `budget100:${data.month}`;
  if (notify.budget && budget > 0 && pct >= 80) {
    const over = s.spent >= budget;
    const key = over ? overKey : nearKey;
    if (!newMarks[key]) {
      newMarks[nearKey] = 1;
      if (over) newMarks[overKey] = 1;
      const days = `${s.daysLeft} ${s.daysLeft === 1 ? "day" : "days"}`;
      nowItems.push({
        key,
        title: `You've used ${pct}% of ${monthName}'s budget`,
        body: over
          ? s.spent > budget
            ? `You're ${formatINR(s.spent - budget)} over, with ${days} to go.`
            : `Nothing left for the ${days} to go.`
          : `${formatINR(Math.max(0, s.budgetLeft))} left for the ${days} to go.`,
        at: now.toISOString(),
        route: "/overview",
      });
    }
  }

  for (const g of data.goals) {
    if (g.target <= 0) continue;
    const quarter = Math.min(4, Math.floor((g.assigned / g.target) * 4));
    const key = `goal:${g.id}`;
    const seen = newMarks[key];
    newMarks[key] = Math.max(seen ?? 0, quarter);
    // First sight of a goal only records where it stands; announcing old progress would be noise.
    if (seen === undefined || quarter <= seen || !notify.goals) continue;
    nowItems.push({
      key: `${key}:${quarter}`,
      title: quarter === 4 ? `${g.name} is fully funded 🎉` : `${g.name} is ${quarter * 25}% funded`,
      body: quarter === 4 ? "Time to treat yourself, guilt-free." : "Keep it going.",
      at: now.toISOString(),
      route: "/overview#wishlist",
    });
  }

  return { later, nowItems, marks: newMarks };
}

/** Moves reminders whose time has passed from "scheduled" into the inbox. */
export async function collectFired() {
  const st = useSettings.getState();
  const now = Date.now();
  const fired = st.scheduled.filter((x) => Date.parse(x.at) <= now);
  if (!fired.length) return;
  await st.addToInbox(fired.map((x) => ({ key: x.key, title: x.title, body: x.body, at: x.at, route: x.route })));
  // Filter what's scheduled now, not the list read above: a re-plan may have replaced it meanwhile.
  const latest = useSettings.getState();
  await latest.set({ scheduled: latest.scheduled.filter((x) => Date.parse(x.at) > now) });
}

/** Settings' "Send a test notification". Outside the ids used here (1… for planned ones, 90 000… for "now" ones). */
export const TEST_NOTIFICATION_ID = 77_777;

/** Cancels the planned reminders (not a test notification that's on its way). */
async function cancelPending() {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter((n) => n.id !== TEST_NOTIFICATION_ID);
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
}

let running: Promise<void> | null = null;

/** Re-plans every reminder from the current month's data. Safe to call often. */
export function syncReminders(data: DashboardData, s: Summary): Promise<void> {
  const run = async () => {
    await collectFired();
    const st = useSettings.getState();
    if (!st.notify.on) {
      if (native) await cancelPending().catch(() => undefined);
      if (st.scheduled.length) await st.set({ scheduled: [] });
      return;
    }
    const now = new Date();
    const { later, nowItems, marks } = plan(data, s, now);
    const scheduled: Scheduled[] = later.map((x, i) => ({ ...x, id: i + 1 }));
    if (native) {
      await cancelPending().catch(() => undefined);
      const toAndroid = [
        ...scheduled.map((x) => ({ id: x.id, at: new Date(x.at), x })),
        ...nowItems.map((x, i) => ({ id: 90_000 + i, at: new Date(Date.now() + 1500), x })),
      ];
      if (toAndroid.length) {
        await LocalNotifications.schedule({
          notifications: toAndroid.map(({ id, at: when, x }) => ({
            id,
            title: x.title,
            body: x.body,
            // Android shows one line until the notification is expanded; largeBody makes it expandable.
            largeBody: x.body,
            schedule: { at: when, allowWhileIdle: true },
            isExactNotification: false,
            extra: { route: x.route },
          })),
        }).catch((err) => console.error("Scheduling reminders failed", err));
      }
    }
    await st.set({ scheduled, marks });
    if (nowItems.length) await useSettings.getState().addToInbox(nowItems);
  };
  // One at a time: a newer call waits for the running one, then plans from the newest data.
  running = (running ?? Promise.resolve()).then(run, run);
  return running;
}

/**
 * Shows a notification in a few seconds, as the real ones look, so the person can lock the phone or
 * leave the app to see it. "blocked" when Android doesn't allow paisa to notify; "unsupported" in a browser.
 */
export async function sendTestNotification(inSeconds = 5): Promise<"sent" | "blocked" | "unsupported"> {
  if (!native) return "unsupported";
  let { display } = await LocalNotifications.checkPermissions();
  if (display !== "granted") ({ display } = await LocalNotifications.requestPermissions());
  if (display !== "granted") return "blocked";
  await LocalNotifications.cancel({ notifications: [{ id: TEST_NOTIFICATION_ID }] }).catch(() => undefined);
  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_NOTIFICATION_ID,
        title: "This is how paisa reminds you",
        body: "Bills, budget and goal alerts look like this.",
        largeBody: "Bills due, a nudge to log spends, and budget and goal alerts look like this. Tap one to open the right screen.",
        schedule: { at: new Date(Date.now() + inSeconds * 1000), allowWhileIdle: true },
        isExactNotification: false,
        smallIcon: "ic_stat_paisa",
        iconColor: "#E8532F",
        extra: { route: "/settings" },
      },
    ],
  });
  return "sent";
}

/** Asks Android for permission to notify. Returns whether it was granted. */
export async function askPermission(): Promise<boolean> {
  if (!native) return true;
  const { display } = await LocalNotifications.requestPermissions();
  return display === "granted";
}

/** Turns everything off: cancels what's scheduled. */
export async function stopAll() {
  if (native) await cancelPending().catch(() => undefined);
  await useSettings.getState().set({ scheduled: [] });
}
