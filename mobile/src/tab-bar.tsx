import { Link, useLocation } from "react-router";
import { NAV } from "@/components/dashboard/header";
import { useUI } from "@/stores/ui";

/**
 * The app's pages as a floating dock at the bottom, in thumb reach, with Quick add at its end.
 * The active tab is circled by paisa's ring, which draws itself in when you switch, with the page's
 * name under it (styles.css, "Tab dock"). Only the active tab is named, so the dock stays small. Replaces the header's tab row and the floating add button, both hidden in the app.
 */

const TABS = [
  ...NAV.map((n) => ({ href: n.href, label: n.label, icon: n.icon })),
  { href: "/notifications", label: "Alerts", icon: "ri-notification-3-line" },
];

/** paisa's ring: a coral arc with a gap and a dot, drawn around the active tab. */
function Ring() {
  return (
    <svg viewBox="0 0 256 256" className="tab-ring pointer-events-none absolute inset-0 size-full" aria-hidden>
      <circle cx="128" cy="128" r="112" fill="none" stroke="#E8532F" strokeWidth="11" strokeLinecap="round" className="tab-ring-arc" />
      <circle cx="207" cy="49" r="11" className="tab-ring-dot fill-(--p-ink)" />
    </svg>
  );
}

export function TabBar({ unread = 0 }: { unread?: number }) {
  const { pathname } = useLocation();
  const openModal = useUI((s) => s.openModal);
  return (
    <nav
      aria-label="Pages"
      data-tab-dock
      className="fixed bottom-[calc(16px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 flex -translate-x-1/2 items-start gap-1.5 rounded-[34px] border border-(--p-line) bg-(--p-surface) px-2.5 pt-2 pb-1.5 shadow-(--p-shadow-floating)"
    >
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            to={t.href}
            replace
            aria-label={t.label + (t.href === "/notifications" && unread > 0 ? `, ${unread} unread` : "")}
            aria-current={active ? "page" : undefined}
            className="flex w-[54px] flex-col items-center"
          >
            <span className="relative grid size-[50px] place-items-center">
              {/* Keyed by the page, so switching remounts it and the draw-in animation runs again. */}
              {active && <Ring key={pathname} />}
              <span
                key={active ? `on-${pathname}` : "off"}
                className={`grid size-[40px] place-items-center rounded-full transition-colors ${
                  active ? "tab-pop bg-(--p-surface2) text-(--p-ink)" : "bg-(--p-surface2)/60 text-(--p-fg3)"
                }`}
              >
                <i className={`${t.icon} text-[19px]`} aria-hidden />
              </span>
              {t.href === "/notifications" && unread > 0 && (
                <span className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full border-2 border-(--p-surface) bg-(--p-accent) px-1 text-[9px] font-semibold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </span>
            {/* The page's name, under the ring; the link's label already says it to screen readers. */}
            <span aria-hidden className="mt-px h-3 text-[10px] leading-3 font-medium whitespace-nowrap text-(--p-ink)">
              {active && (
                <span key={pathname} className="tab-label block">
                  {t.label}
                </span>
              )}
            </span>
          </Link>
        );
      })}
      <button
        type="button"
        aria-label="Add"
        onClick={() => openModal("Spend")}
        className="tab-press mt-px ml-1 grid size-[48px] place-items-center rounded-full bg-(--p-primary) text-(--p-onPrimary)"
      >
        <i className="ri-add-line text-[26px]" aria-hidden />
      </button>
    </nav>
  );
}
