import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { addDays } from "@/lib/dates";
import type { Summary } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import type { DashboardData } from "@/lib/types";
import { useSettings, type InboxItem, type Scheduled } from "../settings-store";

/**
 * Works out the reminders from the person's own data and hands them to Android, all on the phone:
 *
 * - a nudge to log spends at a set time each day (skipped today once something is logged),
 * - bills, the day before and on the day they're due,
 * - once a month, when 80% of the budget is used,
 * - when a goal reaches 25%, 50%, 75% and 100%.
 *
 * It runs whenever the overview's data changes, so a paid bill or a logged spend updates the plan.
 * Fired reminders are copied into the in-app inbox.
 */

const native = Capacitor.isNativePlatform();
const at = (dayISO: string, hhmm: string) => new Date(`${dayISO}T${hhmm}:00`);

type Item = Omit<InboxItem, "read">;

function plan(data: DashboardData, s: Summary, now: Date) {
  const { notify, marks } = useSettings.getState();
  const later: Item[] = [];
  const nowItems: Item[] = [];
  const newMarks = { ...marks };
  const today = data.today;

  if (notify.daily) {
    for (let d = 0; d < 7; d++) {
      const day = addDays(today, d);
      const when = at(day, notify.dailyAt);
      if (when <= now || (d === 0 && s.todaySpent > 0)) continue;
      later.push({
        key: `daily:${day}`,
        title: "Spent anything today?",
        body: "Log it now so tomorrow's number stays right.",
        at: when.toISOString(),
        route: "add:spend",
      });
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

  const budget = data.settings.monthlyBudget;
  const budgetKey = `budget80:${data.month}`;
  if (notify.budget && budget > 0 && s.spent >= budget * 0.8 && !newMarks[budgetKey]) {
    newMarks[budgetKey] = 1;
    nowItems.push({
      key: budgetKey,
      title: "You've used 80% of this month's budget",
      body: `${formatINR(Math.max(0, s.budgetLeft))} left for the ${s.daysLeft} days to go.`,
      at: now.toISOString(),
      route: "/overview",
    });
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
  await useSettings.getState().set({ scheduled: st.scheduled.filter((x) => Date.parse(x.at) > now) });
}

async function cancelPending() {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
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
