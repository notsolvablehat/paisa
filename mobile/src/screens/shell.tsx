import { NativeScreen, ScreenTitle } from "./ui";

/** A full-screen page for the app's own flows: back arrow, large title, content. */
export function Screen({
  title,
  subtitle,
  back,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  back?: string | -1;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <NativeScreen back={back} onBack={onBack}>
      <ScreenTitle title={title} subtitle={subtitle} />
      <div className="pb-8">{children}</div>
    </NativeScreen>
  );
}

/** A large tappable choice: icon, title, one line of explanation. */
export function Choice({
  icon,
  title,
  children,
  onClick,
  disabled,
}: {
  icon: string;
  title: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-start gap-3.5 rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface) p-4 text-left transition-colors hover:border-(--p-lineStrong) active:bg-(--p-surface2) disabled:opacity-60"
    >
      <span className="grid size-10 flex-none place-items-center rounded-full bg-(--p-surface2) text-(--p-ink)">
        <i className={`${icon} text-[19px]`} aria-hidden />
      </span>
      <span className="grid gap-1">
        <span className="text-[15px] font-medium text-(--p-ink)">{title}</span>
        <span className="text-[13px] leading-normal text-(--p-fg2)">{children}</span>
      </span>
    </button>
  );
}

/** A coloured note: warn for anything that can lose data. */
export function Note({ tone = "info", children }: { tone?: "info" | "warn"; children: React.ReactNode }) {
  const cls =
    tone === "warn"
      ? "border-(--p-warnLine) bg-(--p-warnTint) text-(--p-warn)"
      : "border-(--p-line) bg-(--p-surface2) text-(--p-fg2)";
  return (
    <div role="note" className={`flex items-start gap-2 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-[13px] leading-normal ${cls}`}>
      <i className={`${tone === "warn" ? "ri-error-warning-line" : "ri-information-line"} text-[16px] leading-5`} aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function Counts({ c }: { c: { transactions: number; incomes: number; bills: number; goals: number; categories: number } }) {
  const rows: [string, number][] = [
    ["Spends", c.transactions],
    ["Income", c.incomes],
    ["Reminders", c.bills],
    ["Goals", c.goals],
    ["Categories", c.categories],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-[var(--radius-control)] bg-(--p-surface2) px-4 py-3 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between">
          <dt className="text-(--p-fg2)">{k}</dt>
          <dd className="font-medium tabular-nums">{v.toLocaleString("en-IN")}</dd>
        </div>
      ))}
    </dl>
  );
}
