import { useEffect, useRef, type RefObject } from "react";

/** Where rows fold into cards and the swipe styles apply (globals.css). Wider screens scroll the table sideways instead. */
const PHONE = "(max-width: 620px)";

type SwipeActions = { left?: { label: string; run: () => void }; right?: { label: string; run: () => void } } | null;

/**
 * Swipe actions for table rows on a phone: drag a row left or right past a threshold to run that
 * side's action (e.g. left = delete, right = edit). Rows are found by the table's `data-row-key`.
 * Only touch input on phone widths swipes; mouse and keyboard keep the row's own buttons. Styles: globals.css.
 */
export function useRowSwipe(
  container: RefObject<HTMLElement | null>,
  actions: {
    /** Null when the row has no swipe actions. */
    forRow: (key: string) => SwipeActions;
  },
) {
  // The latest actions, read when a swipe starts, so re-renders don't re-attach listeners mid-swipe.
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    const THRESHOLD = 96;
    let row: HTMLElement | null = null;
    let x0 = 0;
    let y0 = 0;
    let dx = 0;
    let horizontal: boolean | null = null;
    let acts: SwipeActions = null;

    const reset = (r: HTMLElement) => {
      r.removeAttribute("data-swipe");
      r.removeAttribute("data-swipe-label");
      r.removeAttribute("data-swipe-ready");
      r.style.removeProperty("--swipe-x");
    };
    const down = (e: TouchEvent) => {
      // Listens on the document: the table mounts after its data loads, later than this effect.
      const el = container.current;
      const target = e.target as HTMLElement;
      const tr = el?.contains(target) && window.matchMedia(PHONE).matches ? target.closest<HTMLElement>("tr[data-row-key]") : null;
      acts = tr ? latest.current.forRow(tr.dataset.rowKey!) : null;
      row = acts ? tr : null;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      dx = 0;
      horizontal = null;
    };
    const move = (e: TouchEvent) => {
      if (!row || !acts) return;
      const mx = e.touches[0].clientX - x0;
      const my = e.touches[0].clientY - y0;
      if (horizontal === null && Math.abs(mx) + Math.abs(my) > 10) horizontal = Math.abs(mx) > Math.abs(my);
      if (!horizontal) return;
      const side = mx < 0 ? acts.left : acts.right;
      dx = side ? Math.max(-160, Math.min(160, mx)) : 0;
      row.dataset.swipe = dx < 0 ? "left" : "right";
      row.dataset.swipeLabel = side?.label ?? "";
      row.toggleAttribute("data-swipe-ready", Math.abs(dx) >= THRESHOLD);
      row.style.setProperty("--swipe-x", `${dx}px`);
    };
    const up = () => {
      if (!row || !acts) return;
      const r = row;
      const side = dx < 0 ? acts.left : acts.right;
      if (horizontal && side && Math.abs(dx) >= THRESHOLD) side.run();
      reset(r);
      row = null;
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      if (row) reset(row);
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, [container]);
}
