import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { useUI } from "@/stores/ui";
import { useSettings } from "../settings-store";
import { askPermission } from "./schedule";

/** The Alerts tab: reminders paisa has shown, newest first. Opening it marks them read. */
export function NotificationsPage() {
  const navigate = useNavigate();
  const { inbox, notify, loaded, markAllRead, setNotify } = useSettings();

  useEffect(() => {
    if (loaded && inbox.some((i) => !i.read)) void markAllRead();
  }, [loaded, inbox, markAllRead]);

  const open = (route: string) => {
    if (route === "add:spend") {
      void navigate("/overview");
      useUI.getState().openModal("Spend");
    } else void navigate(route);
  };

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

      {loaded && !notify.on && (
        <div className="grid gap-3 rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface) p-5">
          <div className="text-[15px] font-medium">Notifications are off</div>
          <p className="text-sm text-(--p-fg2)">
            Turn them on for a daily nudge to log spends, bill reminders, and budget and goal milestones.
          </p>
          <Button
            className="justify-self-start"
            onClick={async () => {
              const granted = await askPermission();
              await setNotify({ asked: true, on: granted });
            }}
          >
            Turn on
          </Button>
        </div>
      )}

      {inbox.length === 0 ? (
        <div className="grid place-items-center gap-2 py-16 text-center">
          <i className="ri-notification-off-line text-[28px] text-(--p-fg3)" aria-hidden />
          <div className="text-[15px] font-medium">No alerts yet</div>
          <p className="max-w-[260px] text-sm text-(--p-fg3)">Reminders you get show up here, so you can find them later.</p>
        </div>
      ) : (
        <ul className="divide-y divide-(--p-line) rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface)">
          {inbox.map((i) => (
            <li key={i.key}>
              <button type="button" onClick={() => open(i.route)} className="flex w-full gap-3 px-4 py-3.5 text-left active:bg-(--p-surface2)">
                <span className={`mt-1.5 size-2 flex-none rounded-full ${i.read ? "bg-transparent" : "bg-(--p-accent)"}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{i.title}</span>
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
