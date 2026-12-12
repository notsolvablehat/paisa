import { useState } from "react";
import { useNavigate } from "react-router";
import { verify } from "../lock";
import { askPermission, stopAll } from "../notifications/schedule";
import { useSettings } from "../settings-store";
import { Note } from "./shell";
import { NativeScreen, ScreenTitle, Section, SwitchRow } from "./ui";

/** Settings: notifications, app lock, and a way to Storage & backup. Everything here stays on the phone. */
export function SettingsScreen() {
  const navigate = useNavigate();
  const { notify, setNotify, lock, set } = useSettings();
  const [message, setMessage] = useState<string | null>(null);

  const setOn = async (on: boolean) => {
    setMessage(null);
    if (!on) {
      await setNotify({ on: false, asked: true });
      await stopAll();
      return;
    }
    const granted = await askPermission();
    await setNotify({ on: granted, asked: true });
    if (!granted) setMessage("Android blocked notifications for paisa. Allow them in Settings › Apps › paisa › Notifications.");
  };

  const setLock = async (on: boolean) => {
    setMessage(null);
    // Turning the lock on (or off) needs a successful unlock, so nobody else can change it.
    const r = await verify(on ? "Confirm it's you to turn on the app lock." : "Confirm it's you to turn off the app lock.");
    if (r.ok) await set({ lock: on });
    else setMessage(r.message);
  };

  const time = (value: string, onChange: (v: string) => void, label: string) => (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className="h-10 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface) px-3 text-[15px] text-(--p-ink)"
    />
  );

  return (
    <NativeScreen back={-1}>
      <ScreenTitle title="Settings" />
      {message && (
        <div className="mb-5">
          <Note tone="warn">{message}</Note>
        </div>
      )}

      <Section title="Notifications">
        <SwitchRow title="Allow notifications" detail="Worked out on this phone from your own data." checked={notify.on} onChange={(v) => void setOn(v)} />
        <SwitchRow
          title="Daily reminder to log spends"
          detail="Skipped on days you've already logged something."
          checked={notify.daily}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ daily: v })}
        />
        {notify.on && notify.daily && (
          <div className="flex items-center justify-between py-3">
            <span className="text-[15px] text-(--p-fg2)">Remind me at</span>
            {time(notify.dailyAt, (v) => void setNotify({ dailyAt: v }), "Daily reminder time")}
          </div>
        )}
        <SwitchRow
          title="Bills due"
          detail="The day before and on the day."
          checked={notify.bills}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ bills: v })}
        />
        {notify.on && notify.bills && (
          <div className="flex items-center justify-between py-3">
            <span className="text-[15px] text-(--p-fg2)">Remind me at</span>
            {time(notify.billsAt, (v) => void setNotify({ billsAt: v }), "Bill reminder time")}
          </div>
        )}
        <SwitchRow
          title="80% of budget used"
          detail="Once a month."
          checked={notify.budget}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ budget: v })}
        />
        <SwitchRow
          title="Goal milestones"
          detail="At 25%, 50%, 75% and fully funded."
          checked={notify.goals}
          disabled={!notify.on}
          onChange={(v) => void setNotify({ goals: v })}
        />
      </Section>

      <Section title="Security">
        <SwitchRow
          title="App lock"
          detail="Fingerprint, face or your screen lock when paisa opens."
          checked={lock}
          onChange={(v) => void setLock(v)}
        />
      </Section>

      <Section title="Data">
        <button type="button" onClick={() => void navigate("/storage")} className="flex w-full items-center gap-4 py-3.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Storage &amp; backup</span>
            <span className="mt-0.5 block text-[13px] text-(--p-fg3)">Where your data lives, export and restore.</span>
          </span>
          <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
        </button>
      </Section>
    </NativeScreen>
  );
}
