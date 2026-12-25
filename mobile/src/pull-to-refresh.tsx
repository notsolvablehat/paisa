import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { dashboardQuery } from "@/hooks/use-dashboard";
import { computeSummary } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import type { DashboardData } from "@/lib/types";
import { tapTick } from "./haptics";

/**
 * Pull down from the top of a page to refresh, like Slack (and like Keizoku, where this comes from): the
 * whole page follows the finger, and paisa's ring draws itself in the space that opens above it, then its
 * dot pops in, with a line of text under it. Letting go past the mark leaves the page resting partly down
 * while the data reloads and the ring spins; then it slides back up. A small tick when it's far enough.
 *
 * Only the page moves: the dock sits outside this wrapper. The transform is removed at rest, because
 * position: fixed (the tour, sheets) doesn't work inside a transformed element.
 *
 * Server mode won't fetch again within 5 seconds of the last fetch (the line still shows), to spare
 * the server; phone mode only re-reads the phone's own database, so it always refreshes.
 */

const LINE = 88; // px the page has to move to count as "refresh", where it rests while reloading, and the loader's height
const FURTHEST = 220; // the page gets heavier as it nears this, and never reaches it
const SLIDE_MS = 320;
const SHOWN_MS = 1400; // long enough to read the line
const HOLD_MS = 8_000; // on a bad connection the page goes back up and the reload carries on behind it
const MIN_GAP_MS = 5_000;
/** Every read's key starts with this (use-dashboard.ts). */
const DATA_KEY = ["dashboard"];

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
function personal(data: DashboardData | undefined): string[] {
  if (!data) return [];
  const s = computeSummary(data);
  if (s.phase !== "current") return [];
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

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Follows the finger at first, then resists more and more. */
const damped = (dy: number) => FURTHEST * (1 - 1 / ((Math.max(0, dy) * 0.8) / FURTHEST + 1));

/** Whether a touch here belongs to something else: a wheel or drag handle, or a list that is scrolled down itself. */
function takesTouch(target: EventTarget | null, page: HTMLElement) {
  for (let el = target instanceof Element ? target : null; el && el !== page; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
    const { touchAction } = getComputedStyle(el);
    if (touchAction === "none" || (touchAction.includes("pan-x") && !touchAction.includes("pan-y"))) return true;
  }
  return false;
}

export function PullToRefresh({ local, children }: { local: boolean; children: React.ReactNode }) {
  const qc = useQueryClient();
  const [phase, setPhase] = useState<"idle" | "pulling" | "refreshing" | "resting">("idle");
  const [line, setLine] = useState("");
  const pageRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const page = pageRef.current;
    const loader = loaderRef.current;
    if (!page || !loader) return;
    let touch: "none" | "maybe" | "pulling" = "none";
    let startX = 0, startY = 0, pulled = 0;
    let busy = false; // sliding back or reloading: a new pull waits for it
    let ticked = false;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Styles are written straight to the elements, so React doesn't redraw on every finger move.
    const place = (px: number, slide: boolean) => {
      const t = slide ? `${SLIDE_MS}ms cubic-bezier(.22,1,.36,1)` : "";
      page.style.transition = slide ? `transform ${t}` : "none";
      page.style.transform = `translate3d(0, ${px}px, 0)`;
      loader.style.transition = slide ? `transform ${t}, clip-path ${t}` : "none";
      loader.style.visibility = "visible";
      // The page's top edge uncovers the loader; pulled further, it stays in the middle of the space.
      loader.style.clipPath = `inset(0 0 ${Math.max(0, LINE - px)}px 0)`;
      loader.style.transform = `translateY(${Math.max(0, px - LINE) / 2}px)`;
    };
    const grow = (px: number) => {
      const g = Math.min(1, px / LINE);
      const part = (from: number, to: number) => String(Math.max(0, Math.min(1, (g - from) / (to - from))));
      loader.style.setProperty("--ring", part(0.25, 0.85));
      loader.style.setProperty("--dot", part(0.8, 1));
    };
    /** Back to an ordinary page, with nothing left on it. */
    const clear = () => {
      page.style.removeProperty("transform");
      page.style.removeProperty("transition");
      loader.style.visibility = "hidden";
    };
    const slideBack = () => {
      busy = true;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      place(0, !still);
      timer = setTimeout(() => {
        clear();
        setPhase("idle");
        busy = false;
      }, still ? 0 : SLIDE_MS + 20);
    };

    const down = (e: TouchEvent) => {
      if (touch === "pulling") {
        // A second finger ends the pull.
        touch = "none";
        return slideBack();
      }
      // Only from the very top, and not while a dialog, sheet or menu is open.
      const ok = !busy && e.touches.length === 1 && window.scrollY <= 0 && !document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') && !takesTouch(e.target, page);
      touch = ok ? "maybe" : "none";
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (touch === "none") return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (touch === "maybe") {
        const dx = Math.abs(x - startX), dy = y - startY;
        if (Math.max(dx, Math.abs(dy)) < 4) return;
        // Up is a scroll, sideways is something else: leave the rest of this touch alone.
        if (dy < dx * 1.5 || window.scrollY > 0) {
          touch = "none";
          return;
        }
        touch = "pulling";
        startY = y; // from here, so the page doesn't jump
        ticked = false;
        const mine = personal(qc.getQueryData(dashboardQuery(null).queryKey));
        setLine(mine.length && Math.random() < 0.5 ? pick(mine) : pick(GENERAL));
        setPhase("pulling");
      }
      // The pull is ours: keep the browser from scrolling or stretching the page as well.
      if (e.cancelable) e.preventDefault();
      pulled = damped(y - startY);
      if (pulled >= LINE && !ticked) {
        ticked = true;
        tapTick();
      } else if (pulled < LINE) ticked = false;
      grow(pulled);
      place(pulled, false);
    };
    const cancel = () => {
      if (touch === "pulling") slideBack();
      touch = "none";
    };
    const up = async () => {
      if (touch !== "pulling" || pulled < LINE) return cancel();
      touch = "none";
      busy = true;
      place(LINE, !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const newest = Math.max(0, ...qc.getQueryCache().findAll({ queryKey: DATA_KEY }).map((q) => q.state.dataUpdatedAt));
      const fresh = !local && Date.now() - newest < MIN_GAP_MS;
      setPhase(fresh ? "resting" : "refreshing");
      const reload = fresh ? null : qc.invalidateQueries({ queryKey: DATA_KEY }).catch(() => undefined);
      await Promise.all([wait(SHOWN_MS), Promise.race([reload, wait(HOLD_MS)])]);
      if (alive) slideBack();
    };

    page.addEventListener("touchstart", down, { passive: true });
    page.addEventListener("touchmove", move, { passive: false });
    page.addEventListener("touchend", up);
    page.addEventListener("touchcancel", cancel);
    return () => {
      alive = false;
      clearTimeout(timer);
      clear();
      page.removeEventListener("touchstart", down);
      page.removeEventListener("touchmove", move);
      page.removeEventListener("touchend", up);
      page.removeEventListener("touchcancel", cancel);
    };
  }, [qc, local]);

  const held = phase === "refreshing" || phase === "resting";
  return (
    <>
      <span role="status" className="sr-only">
        {held && line}
        {phase === "refreshing" && " Refreshing"}
      </span>
      {/* Absolute, not fixed: it scrolls away with the page if someone scrolls while it reloads. */}
      <div
        ref={loaderRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-[env(safe-area-inset-top,0px)] flex flex-col items-center justify-center gap-1.5"
        style={{ height: LINE }}
      >
        <span className="grid size-11 flex-none place-items-center rounded-full border border-(--p-line) bg-(--p-surface)">
          <svg viewBox="0 0 256 256" className={`size-8 ${phase === "refreshing" ? "animate-spin motion-reduce:animate-none" : ""}`}>
            <circle cx="128" cy="128" r="70" fill="none" strokeWidth="22" strokeOpacity="0.14" className="stroke-(--p-ink)" />
            {/* The logo's arc: three quarters round, leaving the gap its dot sits in. */}
            <circle
              cx="128"
              cy="128"
              r="70"
              fill="none"
              stroke="#E8532F"
              strokeWidth="22"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="75 100"
              style={{ strokeDashoffset: "calc(75px - var(--ring, 0) * 75px)", opacity: "calc(var(--ring, 0) * 20)" }}
            />
            <circle cx="177.5" cy="78.5" r="11" className="fill-(--p-ink)" style={{ transform: "scale(var(--dot, 0))", transformOrigin: "177.5px 78.5px" }} />
          </svg>
        </span>
        <span className="max-w-[92vw] text-center text-[13px] leading-[18px] text-(--p-fg2)">{line}</span>
      </div>
      <div ref={pageRef} className="min-h-dvh">
        {children}
      </div>
    </>
  );
}
