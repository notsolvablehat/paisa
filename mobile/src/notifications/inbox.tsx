import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { useUI } from "@/stores/ui";
import { useSettings } from "../settings-store";
import { askPermission } from "./schedule";

/** The Alerts tab: reminders paisa has shown, newest first. Opening it marks them read. */

type Kind = { icon: string; tone: string };

const TONES = {
  neutral: "bg-(--p-surface2) text-(--p-fg2)",
  accent: "bg-(--p-accent)/12 text-(--p-accent)",
  warn: "bg-(--p-warnTint) text-(--p-warn)",
  pos: "bg-(--p-pos)/12 text-(--p-pos)",
};

/** Each kind of alert gets its own icon, from its key ("daily:…", "bill:…", "budget80:…", "goal:…"). */
function kindOf(key: string): Kind {
  const kind = key.slice(0, key.indexOf(":"));
  switch (kind) {
    case "daily":
      return { icon: "ri-edit-2-line", tone: TONES.accent };
    case "bill":
      return { icon: "ri-calendar-event-line", tone: TONES.neutral };
    case "budget80":
      return { icon: "ri-pie-chart-2-line", tone: TONES.warn };
    case "budget100":
      return { icon: "ri-error-warning-line", tone: TONES.warn };
    case "goal":
      return { icon: "ri-flag-line", tone: TONES.pos };
    default:
      return { icon: "ri-notification-3-line", tone: TONES.neutral };
  }
}

function KindIcon({ k, unread }: { k: Kind; unread?: boolean }) {
  return (
    <span className={`relative grid size-9 flex-none place-items-center rounded-full ${k.tone}`}>
      <i className={`${k.icon} text-[17px]`} aria-hidden />
      {unread && (
        <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-(--p-surface) bg-(--p-accent)" aria-hidden />
      )}
    </span>
  );
}

/** What alerts would show, as examples, while notifications are off. */
const EXAMPLES: { key: string; title: string; body: string }[] = [
  { key: "daily:", title: "Spent anything today?", body: "A nudge in the evening, skipped once you've logged something." },
  { key: "bill:", title: "Rent is due tomorrow", body: "Bills the day before and on the day they're due." },
  { key: "budget80:", title: "You've used 85% of the budget", body: "When you're close to the month's budget, and if you go over." },
  { key: "goal:", title: "New bike is 50% funded", body: "Goal milestones at 25%, 50%, 75% and 100%." },
];

export function NotificationsPage() {
  const navigate = useNavigate();
  const { inbox, notify, loaded, markAllRead, setNotify } = useSettings();
  const [blocked, setBlocked] = useState(false);
  const [turningOn, setTurningOn] = useState(false);

  useEffect(() => {
    if (loaded && inbox.some((i) => !i.read)) void markAllRead();
  }, [loaded, inbox, markAllRead]);

  const open = (route: string) => {
    if (route === "add:spend") {
      void navigate("/overview");
      useUI.getState().openModal("Spend");
    } else void navigate(route);
  };

  const turnOn = async () => {
    setTurningOn(true);
    const granted = await askPermission();
    await setNotify({ asked: true, on: granted });
    setBlocked(!granted);
    setTurningOn(false);
  };

  const off = loaded && !notify.on;
  return (
    <section className="grid gap-5">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-[34px] leading-none font-normal tracking-[-0.035em]">Alerts</h1>
        <button
          type="button"
          onClick={() => void navigate("/settings")}
          className="flex h-10 items-center gap-1.5 rounded-full border border-(--p-line) px-3.5 text-sm font-medium"
        >
          <i className="ri-settings-3-line text-[16px]" aria-hidden />
          Settings
        </button>
      </div>

      {off && (
        <div className="grid gap-4 rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface) p-5">
          <div className="grid gap-1.5">
            <div className="flex items-center gap-2 text-[15px] font-medium">
              <i className="ri-notification-off-line text-[18px] text-(--p-fg3)" aria-hidden />
              Notifications are off
            </div>
            <p className="text-sm text-(--p-fg2)">
              Turn them on and paisa lets you know about these, worked out on this phone from your own data. They&apos;re kept
              here too, so you can find them later.
            </p>
          </div>
          <ul className="grid gap-3.5" aria-label="What alerts show">
            {EXAMPLES.map((e) => (
              <li key={e.key} className="flex items-start gap-3">
                <KindIcon k={kindOf(e.key)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{e.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-(--p-fg3)">{e.body}</span>
                </span>
              </li>
            ))}
          </ul>
          {blocked && (
            <p role="alert" className="rounded-[var(--radius-control)] border border-(--p-warnLine) bg-(--p-warnTint) px-3.5 py-2.5 text-[13px] text-(--p-warn)">
              Android blocked notifications for paisa. Allow them in Settings › Apps › paisa › Notifications, then try again.
            </p>
          )}
          <Button size="lg" className="w-full" loading={turningOn} onClick={() => void turnOn()}>
            <i className="ri-notification-3-line text-[17px]" aria-hidden />
            Turn on notifications
          </Button>
          <p className="-mt-1 text-center text-xs text-(--p-fg3)">Choose which ones in Settings.</p>
        </div>
      )}

      {inbox.length === 0 ? (
        // While they're off, the card above already explains this page.
        !off && (
          <div className="grid place-items-center gap-2 py-16 text-center">
            <i className="ri-notification-3-line text-[28px] text-(--p-fg3)" aria-hidden />
            <div className="text-[15px] font-medium">No alerts yet</div>
            <p className="max-w-[260px] text-sm text-(--p-fg3)">Reminders you get show up here, so you can find them later.</p>
          </div>
        )
      ) : (
        <ul className="divide-y divide-(--p-line) rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface)">
          {inbox.map((i) => (
            <li key={i.key}>
              <button type="button" onClick={() => open(i.route)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-(--p-surface2)">
                <KindIcon k={kindOf(i.key)} unread={!i.read} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">
                    {i.title}
                    {!i.read && <span className="sr-only"> (new)</span>}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-(--p-fg2)">{i.body}</span>
                  <span className="mt-1 block text-xs text-(--p-fg3)">
                    {new Date(i.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
