import { useEffect, type RefObject } from "react";

/**
 * Swipe actions for table rows on a phone: drag a row left or right past a threshold to run that
 * side's action (e.g. left = delete, right = edit). Rows are found by the table's `data-row-key`.
 * Only touch input swipes; mouse and keyboard keep the row's own buttons. Styles: globals.css.
 */
export function useRowSwipe(
  container: RefObject<HTMLElement | null>,
  actions: {
    /** Null when the row has no swipe actions (e.g. income rows). */
    forRow: (key: string) => { left?: { label: string; run: () => void }; right?: { label: string; run: () => void } } | null;
  },
) {
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const THRESHOLD = 96;
    let row: HTMLElement | null = null;
    let x0 = 0;
    let y0 = 0;
    let dx = 0;
    let horizontal: boolean | null = null;
    let acts: ReturnType<typeof actions.forRow> = null;

    const reset = (r: HTMLElement) => {
      r.removeAttribute("data-swipe");
      r.removeAttribute("data-swipe-label");
      r.removeAttribute("data-swipe-ready");
      r.style.removeProperty("--swipe-x");
    };
    const down = (e: TouchEvent) => {
      const tr = (e.target as HTMLElement).closest<HTMLElement>("tr[data-row-key]");
      acts = tr ? actions.forRow(tr.dataset.rowKey!) : null;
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
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: true });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, [container, actions]);
}
