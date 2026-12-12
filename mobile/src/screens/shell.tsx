import { useNavigate } from "react-router";
import { AuthCard, AuthShell } from "@/app/(auth)/auth-shell";

/** Full-screen layout for the app's own screens: paisa's sign-in backdrop with one card in the middle. */
export function Screen({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle: string;
  back?: string;
  children: React.ReactNode;
}) {
  return (
    <AuthShell floats={null}>
      {back && <BackButton to={back} />}
      <AuthCard title={title} subtitle={subtitle}>
        {children}
      </AuthCard>
    </AuthShell>
  );
}

export function BackButton({ to, label = "Back", onBack }: { to: string; label?: string; onBack?: () => Promise<void> }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={async () => {
        await onBack?.();
        void navigate(to);
      }}
      className="app-top-inset fixed top-5 right-5 z-30 flex h-10 items-center gap-1.5 rounded-full border border-(--p-line) bg-(--p-surface) px-4 text-sm font-medium text-(--p-ink)"
    >
      <i className="ri-arrow-left-line text-[16px]" aria-hidden />
      {label}
    </button>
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
