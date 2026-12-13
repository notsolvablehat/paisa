import { App as CapApp } from "@capacitor/app";
import { useEffect, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { useAppData } from "@/components/dashboard/app-shell";
import { useLaterLaunch, useSettings } from "../settings-store";
import { Sheet } from "../screens/ui";
import { askPermission, collectFired, syncReminders } from "./schedule";

/**
 * Lives inside the signed-in pages. Re-plans reminders whenever this month's data changes, copies
 * fired ones into the inbox when the app comes back, and asks once whether to turn notifications on.
 */

/**
 * Something else has the person's attention: a dialog, sheet or menu (Quick add, the tour, the avatar
 * menu) or a toast (its Undo would be hidden under the sheet). Don't stack the question on top.
 */
const busyScreen = () =>
  !!document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], section[aria-live="polite"] li');
export function NotificationSync() {
  const { data, summary } = useAppData();
  const { loaded, load, notify, setNotify } = useSettings();
  const laterLaunch = useLaterLaunch();
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (loaded && data && summary?.phase === "current") void syncReminders(data, summary);
  }, [loaded, data, summary, notify]);

  useEffect(() => {
    const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) void collectFired();
    });
    return () => void sub.then((h) => h.remove());
  }, []);

  // Asked once, when it can't interrupt: after the first spend is logged (or on a later launch), and
  // only once nothing else has been open for a couple of seconds.
  const loggedSpend = !!data && data.transactions.length > 0;
  const due = loaded && !notify.asked && !!data && (loggedSpend || laterLaunch);
  useEffect(() => {
    if (!due) return;
    let calm = 0;
    const t = setInterval(() => {
      calm = busyScreen() ? 0 : calm + 500;
      if (calm >= 2000) {
        clearInterval(t);
        setAsk(true);
      }
    }, 500);
    return () => clearInterval(t);
  }, [due]);

  const answer = async (yes: boolean) => {
    setAsk(false);
    const granted = yes ? await askPermission() : false;
    await setNotify({ asked: true, on: granted });
  };

  return (
    <Sheet open={ask} onClose={() => void answer(false)} title="Want reminders from paisa?">
      <ul className="mt-4 mb-6 grid gap-3 text-[15px] text-(--p-fg2)">
        <li className="flex gap-3">
          <i className="ri-edit-2-line mt-0.5 text-[18px] text-(--p-accent)" aria-hidden />
          A nudge each evening to log what you spent
        </li>
        <li className="flex gap-3">
          <i className="ri-notification-3-line mt-0.5 text-[18px] text-(--p-accent)" aria-hidden />
          Bills, the day before and on the day they&apos;re due
        </li>
        <li className="flex gap-3">
          <i className="ri-pie-chart-2-line mt-0.5 text-[18px] text-(--p-accent)" aria-hidden />
          When you&apos;re close to your budget or over it, and goal milestones
        </li>
      </ul>
      <p className="mb-4 text-[13px] text-(--p-fg3)">Worked out on this phone. Change them any time in Settings.</p>
      <Button size="lg" className="w-full" onClick={() => void answer(true)}>
        Turn on
      </Button>
      <button type="button" onClick={() => void answer(false)} className="mt-1 block w-full py-3.5 text-center text-[15px] text-(--p-fg2)">
        Not now
      </button>
    </Sheet>
  );
}
