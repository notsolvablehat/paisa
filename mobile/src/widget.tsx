import { Capacitor, registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { useEffect } from "react";
import { useAppData } from "@/components/dashboard/app-shell";
import { formatINR } from "@/lib/money";

/**
 * Keeps the home-screen widget (android SafeToSpendWidget.java) showing today's safe-to-spend:
 * saves the number where the widget reads it and asks it to redraw. Renders nothing.
 */

const WidgetBridge = registerPlugin<{ refresh: () => Promise<void> }>("WidgetBridge");

export function WidgetSync() {
  const { data, summary } = useAppData();
  const day = data?.today;
  const current = summary?.phase === "current";
  const budget = data?.settings.monthlyBudget ?? 0;
  const safe = summary?.safe ?? 0;
  const left = summary?.budgetLeft ?? 0;

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !day || !current) return;
    const saved =
      budget > 0
        ? { day, amount: formatINR(safe), note: `${formatINR(Math.max(0, left))} left this month` }
        : { day, amount: "—", note: "Set a monthly budget in paisa" };
    void Preferences.set({ key: "paisa.widget", value: JSON.stringify(saved) })
      .then(() => WidgetBridge.refresh())
      .catch(() => undefined);
  }, [day, current, budget, safe, left]);

  return null;
}
