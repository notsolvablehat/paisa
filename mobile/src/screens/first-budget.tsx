import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { daysInMonth, MONTHS_LONG, parseISO, todayISO } from "@/lib/dates";
import { formatINR, MAX_RUPEES } from "@/lib/money";
import { APP_HOME } from "@/lib/site";
import { updateBudget } from "../data/actions";
import { useApp } from "../state";
import { Note } from "./shell";
import { NativeScreen, ScreenTitle } from "./ui";

/**
 * The last onboarding step, after choosing phone mode or creating an account: how much to spend
 * this month. Saved as the monthly budget (the same write as the overview's budget field), so the
 * first overview already shows a real "safe to spend today". Skip leaves it unset.
 */

const lakh = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** What was typed → whole rupees (digits only), or null when empty or too large. */
function toRupees(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_RUPEES ? n : null;
}

export function FirstBudgetScreen() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { mode, token } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!(mode === "local" || (mode === "remote" && token))) return <Navigate to="/" replace />;

  const today = todayISO();
  const { y, m, d } = parseISO(today);
  const daysLeft = daysInMonth(y, m) - d + 1;
  const monthName = MONTHS_LONG[m - 1];
  const rupees = toRupees(text);

  const done = () => void navigate(APP_HOME, { replace: true });

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rupees == null) return;
    setBusy(true);
    setError(null);
    const res = await updateBudget({ key: "monthly", amount: rupees * 100 });
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["dashboard"] });
    done();
  };

  return (
    <NativeScreen
      left={<span className="text-[13px] text-(--p-fg3)">Last step</span>}
      top={
        <button type="button" onClick={done} className="px-3 py-2.5 text-[15px] font-medium text-(--p-fg2)">
          Skip
        </button>
      }
      footer={
        <Button type="submit" form="first-budget" size="lg" className="w-full" loading={busy} disabled={rupees == null}>
          Set my budget
        </Button>
      }
    >
      <ScreenTitle
        title={`How much do you want to spend in ${monthName}?`}
        subtitle="Everything you'll spend this month: food, rent, bills, fun. Not what you save. You can change it any time."
      />
      <form id="first-budget" onSubmit={onSave} className="grid grid-cols-[minmax(0,1fr)] gap-3">
        {/* The size is set here: phones force fields to max(16px, 1em) of their parent (globals.css). */}
        <label className="flex items-baseline gap-1 border-b-[1.5px] border-(--p-lineStrong) pb-2 font-display text-[40px] focus-within:border-(--p-accent)">
          <span className="leading-none text-(--p-fg3)" aria-hidden>
            ₹
          </span>
          <input
            // Text, not number: it shows lakh-style commas (1,00,000) as you type; the keypad is numeric.
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            size={1}
            autoFocus
            aria-label={`Monthly budget for ${monthName}, in rupees`}
            placeholder="30,000"
            value={text}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, String(MAX_RUPEES).length);
              setText(digits ? lakh.format(Number(digits)) : "");
            }}
            className="w-full min-w-0 flex-1 bg-transparent font-display leading-none tracking-[-0.03em] text-(--p-ink) outline-none placeholder:text-(--p-fg3)/40"
          />
        </label>
        <p className="min-h-[40px] text-[13px] leading-normal text-(--p-fg2)" aria-live="polite">
          {rupees != null
            ? `About ${formatINR(Math.floor(rupees / daysLeft) * 100)} a day for the ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left in ${monthName}, before bills and goals.`
            : `paisa splits it over the ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left in ${monthName} and tells you what's safe to spend each day.`}
        </p>
        {error && <Note tone="warn">{error}</Note>}
      </form>
    </NativeScreen>
  );
}
