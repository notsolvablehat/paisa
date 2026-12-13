import { useEffect } from "react";
import { useNavigate } from "react-router";

/**
 * Building blocks for the app's own screens (onboarding, sign-in, storage), laid out like a native
 * app rather than a web page: each screen fills the phone exactly, clear of the status bar and the
 * gesture bar, with its main buttons pinned at the bottom where a thumb reaches them.
 */

const SAFE_TOP = "pt-[env(safe-area-inset-top,0px)]";
const SAFE_BOTTOM = "pb-[max(env(safe-area-inset-bottom,0px),20px)]";

export function NativeScreen({
  back,
  onBack,
  left,
  top,
  footer,
  children,
}: {
  /** Where the back arrow goes; -1 for the previous screen. No arrow when left out (and no onBack). */
  back?: string | -1;
  /** Runs when the back arrow is tapped, before going `back`; alone, it handles the arrow itself. */
  onBack?: () => void | Promise<void>;
  /** The top bar's left side when there is no back arrow (e.g. the logo). */
  left?: React.ReactNode;
  /** Replaces the top bar's right side (e.g. Skip). */
  top?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = async () => {
    await onBack?.();
    if (back === -1) void navigate(-1);
    else if (back) void navigate(back);
  };
  return (
    <div className={`fixed inset-0 z-40 flex flex-col bg-(--p-bg) text-(--p-ink) ${SAFE_TOP}`}>
      <div className="flex h-14 flex-none items-center justify-between px-3">
        {back !== undefined || onBack ? (
          <button
            type="button"
            onClick={() => void goBack()}
            aria-label="Back"
            className="grid size-11 place-items-center rounded-full active:bg-(--p-surface2)"
          >
            <i className="ri-arrow-left-s-line text-[26px]" aria-hidden />
          </button>
        ) : (
          <div className="px-3">{left}</div>
        )}
        {top}
      </div>
      {/* Without a footer, the scrolling content itself keeps its end clear of Android's gesture bar. */}
      <div
        className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-6 ${footer ? "" : "pb-[calc(env(safe-area-inset-bottom,0px)+16px)]"}`}
      >
        {children}
      </div>
      {footer && <div className={`flex-none px-6 pt-3 ${SAFE_BOTTOM}`}>{footer}</div>}
    </div>
  );
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mt-2 mb-6">
      <h1 className="font-display text-[30px] leading-[1.12] font-normal tracking-[-0.035em] text-balance">{title}</h1>
      {subtitle && <p className="mt-2.5 text-[15px] leading-normal text-(--p-fg2) text-pretty">{subtitle}</p>}
    </div>
  );
}

/** The quiet text link under a screen's main button. */
export function FooterLink({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-1 block w-full py-3.5 text-center text-[15px] text-(--p-fg2) active:text-(--p-ink)">
      {children}
    </button>
  );
}

/**
 * A bottom sheet over the current screen. Tapping the dimmed area, Escape, or Android's back button
 * (which sends Escape, see native.ts) closes it.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]">
      <div className="sheet-fade absolute inset-0 bg-black/55" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-state="open"
        className={`sheet-rise absolute inset-x-0 bottom-0 rounded-t-[28px] bg-(--p-surface) px-6 pt-3 ${SAFE_BOTTOM}`}
      >
        <div className="mx-auto mb-5 h-[5px] w-10 rounded-full bg-(--p-lineStrong)" aria-hidden />
        <h2 className="font-display text-[22px] leading-tight font-normal tracking-[-0.03em]">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** One choice in a sheet, drawn as a radio card. */
export function OptionCard({
  selected,
  onSelect,
  icon,
  title,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-start gap-3.5 rounded-[18px] border-[1.5px] bg-(--p-bg) p-4 text-left transition-colors ${
        selected ? "border-(--p-accent)" : "border-(--p-line)"
      }`}
    >
      <i className={`${icon} mt-px text-[20px] ${selected ? "text-(--p-accent)" : "text-(--p-fg2)"}`} aria-hidden />
      <span className="flex-1">
        <span className="block text-[16px] font-medium">{title}</span>
        <span className="mt-1 block text-[13px] leading-[1.45] text-(--p-fg3)">{children}</span>
      </span>
      <span
        aria-hidden
        className={`mt-0.5 size-5 flex-none rounded-full ${selected ? "border-[6px] border-(--p-accent)" : "border-2 border-(--p-lineStrong)"}`}
      />
    </button>
  );
}

/** An on/off switch row, as in Android settings. */
export function SwitchRow({
  title,
  detail,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  detail?: React.ReactNode;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-4 py-3.5 text-left disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        {detail && <span className="mt-0.5 block text-[13px] leading-snug text-(--p-fg3)">{detail}</span>}
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 flex-none rounded-full transition-colors ${checked ? "bg-(--p-accent)" : "bg-(--p-lineStrong)"}`}
      >
        <span
          className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`}
        />
      </span>
    </button>
  );
}

/** A titled group of settings rows. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="mb-1 text-[13px] font-medium tracking-wide text-(--p-fg3) uppercase">{title}</h2>
      <div className="divide-y divide-(--p-line)">{children}</div>
    </section>
  );
}
