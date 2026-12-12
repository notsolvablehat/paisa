import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useAppData } from "@/components/dashboard/app-shell";
import type { Summary } from "@/lib/finance";
import { formatINR } from "@/lib/money";

/**
 * Pull down from the top of a page to refresh. paisa's ring draws itself closed as you pull, a
 * line of text shows under it, and letting go past the mark spins it while the data reloads.
 *
 * Server mode won't fetch again within a minute of the last fetch (the line still shows), to spare
 * the server; phone mode only re-reads the phone's own database, so it always refreshes.
 */

const LINE = 76; // px of (damped) pull that counts as "refresh"
const MIN_GAP_MS = 60_000;

const GENERAL = [
  "Chai counts too ☕",
  "Drink water. It's free.",
  "Every rupee has a job.",
  "Future you says thanks.",
  "Check the fridge before ordering in.",
  "Small spends, big months.",
  "Fun fact: a paisa is 1/100th of a rupee.",
  "Sale price is still a price.",
  "Cancel one subscription you forgot about.",
  "Breathe. Budgets bend, they don't break.",
  "Wishlist first, cart later.",
  "Cash, card or UPI, it all counts.",
  "Saving is spending on future you.",
  "A tiny spend logged beats a big one forgotten.",
  "Sleep on big buys.",
];

/** Kind lines from the person's own numbers, when they apply. */
function personal(data: ReturnType<typeof useAppData>["data"], s: Summary | undefined): string[] {
  if (!data || !s || s.phase !== "current") return [];
  const out: string[] = [];
  const budget = data.settings.monthlyBudget;
  if (budget > 0) {
    const fairDaily = budget / s.dim;
    if (s.safe < fairDaily * 0.5) out.push("Tight day. You've got this.");
    const expected = (budget * s.elapsedPct) / 100;
    const under = expected - s.spent;
    if (under >= 10_000) out.push(`${formatINR(Math.floor(under / 100) * 100)} under budget so far. Nice.`);
  }
  if (s.todaySpent === 0 && new Date().getHours() >= 18) out.push("Quiet day? Or did something slip by?");
  return out;
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export function PullToRefresh({ local }: { local: boolean }) {
  const qc = useQueryClient();
  const { data, summary } = useAppData();
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<"idle" | "pulling" | "refreshing" | "resting">("idle");
  const [line, setLine] = useState("");
  const start = useRef<number | null>(null);
  const pulled = useRef(0);
  const lines = useRef<{ general: string[]; personal: string[] }>({ general: GENERAL, personal: [] });

  useEffect(() => {
    lines.current.personal = personal(data, summary);
  }, [data, summary]);

  useEffect(() => {
    const down = (e: TouchEvent) => {
      // Only from the very top, and not while a dialog or sheet is open.
      const ok = window.scrollY <= 0 && !document.querySelector('[role="dialog"]');
      start.current = ok ? e.touches[0].clientY : null;
      if (ok) {
        const mine = lines.current.personal;
        setLine(mine.length && Math.random() < 0.5 ? pick(mine) : pick(lines.current.general));
      }
    };
    const move = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0].clientY - start.current;
      pulled.current = dy > 0 ? Math.min(dy * 0.5, LINE * 1.35) : 0;
      setPull(pulled.current);
      setPhase(pulled.current > 0 ? "pulling" : "idle");
    };
    const up = async () => {
      if (start.current == null) return;
      start.current = null;
      const far = pulled.current >= LINE;
      pulled.current = 0;
      setPull(0);
      if (!far) return setPhase("idle");

      const newest = Math.max(0, ...qc.getQueryCache().getAll().map((q) => q.state.dataUpdatedAt));
      const fresh = !local && Date.now() - newest < MIN_GAP_MS;
      const shown = new Promise((r) => setTimeout(r, 1400)); // long enough to read the line
      if (fresh) {
        setPhase("resting");
        await shown;
      } else {
        setPhase("refreshing");
        await Promise.all([qc.invalidateQueries(), shown]);
      }
      setPhase("idle");
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [qc, local]);

  if (phase === "idle") return null;
  const held = phase === "refreshing" || phase === "resting";
  const progress = held ? 1 : Math.min(1, pull / LINE);
  const offset = held ? LINE : pull;
  const C = 2 * Math.PI * 70;

  return (
    <div
      role={held ? "status" : undefined}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center gap-2"
      style={{ top: `calc(env(safe-area-inset-top, 0px) + ${offset - 40}px)`, opacity: Math.min(1, progress * 1.6) }}
    >
      <span className="grid size-11 place-items-center rounded-full border border-(--p-line) bg-(--p-surface) shadow-(--p-shadow-raised)">
        <svg viewBox="0 0 256 256" className={`size-7 ${phase === "refreshing" ? "animate-spin" : ""}`} aria-hidden>
          <circle cx="128" cy="128" r="70" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="22" className="text-(--p-ink)" />
          <circle
            cx="128"
            cy="128"
            r="70"
            fill="none"
            stroke="#E8532F"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={`${progress * C} ${C}`}
            transform="rotate(-90 128 128)"
          />
          {progress >= 1 && <circle cx="177.5" cy="78.5" r="11" className="fill-(--p-ink)" />}
        </svg>
      </span>
      {progress >= 0.35 && (
        <span className="max-w-[80vw] rounded-full bg-(--p-surface) px-3 py-1 text-center text-[13px] text-(--p-fg2) shadow-(--p-shadow-raised)">
          {line}
          {phase === "refreshing" && <span className="sr-only"> Refreshing</span>}
        </span>
      )}
    </div>
  );
}
