"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BarChart } from "@/components/arc/bar-chart/bar-chart";
import { Button } from "@/components/arc/button/button";
import {
  LineChart,
  type LineChartSeries,
} from "@/components/arc/line-chart/line-chart";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { updateCategoryBudget } from "@/server/actions";
import { useAction } from "@/hooks/use-dashboard";
import { useDeleteSpend } from "@/hooks/use-delete-spend";
import { dayMonth, monthLabel, monthRange } from "@/lib/dates";
import {
  buildChart,
  categoryRows,
  type Range,
  type Summary,
} from "@/lib/finance";
import { formatINR, formatTotalINR } from "@/lib/money";
import type { DashboardData } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useUI } from "@/stores/ui";
import { HelpTip } from "./help-tip";
import {
  AmountEdit,
  Chip,
  EmptyState,
  KeyHint,
  Panel,
  SectionHeader,
  Segmented,
  TapOrClick,
} from "./primitives";

/** Charts take rupees; the app stores paise. */
const R = (paise: number) => paise / 100;
const fmtR = (rupees: number) => formatINR(Math.round(rupees * 100));

export function Spending({ data, s }: { data: DashboardData; s: Summary }) {
  return (
    <section aria-label="Spending">
      <SectionHeader
        title="Spending"
        right={
          <span className="text-[13px] text-(--p-fg3)">
            {data.settings.monthlyBudget > 0
              ? `${formatINR(s.spent)} of ${formatINR(data.settings.monthlyBudget)}`
              : `${formatTotalINR(s.spent)} spent`}
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <SpendChart data={data} s={s} />
        <CategoryList data={data} />
      </div>
    </section>
  );
}

/* ───────────────────────────── chart ───────────────────────────── */

const SERIES_MONTH: LineChartSeries[] = [
  { key: "spent", label: "Spent", color: "var(--p-ink)", area: true },
  { key: "income", label: "Income", color: "var(--p-pos)", area: false },
  {
    key: "budget",
    label: "Budget",
    color: "var(--p-accent)",
    dashed: true,
    area: false,
  },
];

function SpendChart({ data, s }: { data: DashboardData; s: Summary }) {
  const range = useUI((st) => st.range);
  const setRange = useUI((st) => st.setRange);
  const c = useMemo(
    () => buildChart(range, data, s, formatINR),
    [range, data, s],
  );
  const shown = c.bars.filter((b) => !b.future);
  const period =
    range === "year"
      ? `${data.history.years[0].year}–${data.history.years[2].year}`
      : range === "month"
        ? c.caption.replace(/^Spent /, "")
        : monthLabel(data.month);

  const daysOver = c.bars.filter((b) => b.over).length;

  return (
    <Panel className="min-w-0" data-tour="spending">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-0.5 text-[13px] text-(--p-fg2)">
          {c.caption}
          <HelpTip topic="chart" />
        </div>
        <Segmented<Range>
          fill
          className="sm:w-auto! sm:[&>div]:inline-flex! sm:[&>div]:w-auto sm:[&>div>div]:w-auto"
          ariaLabel="Chart range"
          options={["day", "week", "month", "year"]}
          labels={{ day: "Day", week: "Week", month: "Month", year: "Year" }}
          value={range}
          onChange={setRange}
        />
      </div>

      {range === "day" || range === "week" ? (
        shown.every((b) => b.value === 0) ? (
          <EmptyState scene="inbox" compact title="Nothing to chart yet">
            {shown.length === 0
              ? "This month hasn't started."
              : "Your daily spending will show up here."}
          </EmptyState>
        ) : (
          <BarChart
            label={c.caption}
            period={period}
            data={shown.map((b) => ({
              key: b.title,
              label: b.title,
              axisLabel: b.label || undefined,
              value: R(b.value),
            }))}
            averageLabel={range === "day" ? "Daily average" : "Weekly average"}
            average={c.average === undefined ? undefined : R(c.average)}
            valueLabel="Spent"
            categoryLabel={range === "day" ? "Day" : "Week"}
            height={220}
            formatValue={fmtR}
          />
        )
      ) : (
        <>
          <div className="mb-2">
            <div className="font-display text-[clamp(28px,3cqw,36px)] tracking-[-.03em]">
              {formatTotalINR(c.total)}
            </div>
            <div className="text-xs text-(--p-fg3)">{period}</div>
          </div>
          <LineChart
            label={c.caption}
            series={range === "month" ? SERIES_MONTH : SERIES_MONTH.slice(0, 2)}
            data={c.bars.map((b) => ({
              key: b.title,
              label: b.title,
              axisLabel: b.label,
              values: {
                spent: R(b.value),
                income: R(b.income),
                ...(c.budgetLine != null ? { budget: R(c.budgetLine) } : {}),
              },
            }))}
            height={240}
            formatValue={(v) => fmtR(v)}
            formatTick={(v) =>
              `₹${new Intl.NumberFormat("en-IN", { notation: "compact" }).format(v)}`
            }
            categoryLabel={range === "month" ? "Month" : "Year"}
          />
        </>
      )}
      {range === "day" && data.settings.dailyBudget > 0 && (
        <p className="mt-3 text-xs text-(--p-fg3)">
          Daily budget {formatINR(data.settings.dailyBudget)} ·{" "}
          {daysOver > 0 ? (
            <span className="text-(--p-warn)">
              {daysOver} {daysOver === 1 ? "day" : "days"} over
            </span>
          ) : (
            "no days over"
          )}
        </p>
      )}
    </Panel>
  );
}

/* ───────────────────────────── categories ───────────────────────────── */

function CategoryList({ data }: { data: DashboardData }) {
  const rows = useMemo(
    () => categoryRows(data.categories, data.transactions),
    [data],
  );
  const save = useAction(updateCategoryBudget, { success: "Budget updated" });

  return (
    // Side by side (lg+), the chart card sets the row height and this list scrolls inside it,
    // scrollbar hidden, a fade at the bottom hinting there's more. Stacked, it's just a list.
    <Panel className="flex min-w-0 flex-col">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-0.5 text-sm font-medium">
          By category
          <HelpTip topic="category" />
        </h3>
        <span className="text-xs text-(--p-fg3)">
          <TapOrClick /> a budget to edit
        </span>
      </div>
      {rows.length === 0 && (
        <EmptyState scene="search" compact title="No category spending yet">
          Spends you add will be grouped here.
        </EmptyState>
      )}
      <div className="lg:relative lg:min-h-0 lg:flex-1">
        <div className="flex flex-col lg:absolute lg:-inset-x-3 lg:inset-y-0 lg:overflow-y-auto lg:px-3 lg:pb-6 lg:[mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)] lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden">
          {rows.map((r) => (
            <div
              key={r.id}
              className={cn(
                "-mx-3 grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[14px] px-3 py-2.5",
                r.over && "bg-(--p-overTint)",
              )}
            >
              <span
                className="row-span-2 grid size-7 place-items-center rounded-full"
                style={{
                  background: `color-mix(in oklab, ${r.color} 14%, transparent)`,
                }}
              >
                <i
                  className={cn(r.icon, "text-[15px]")}
                  style={{ color: r.color }}
                  aria-hidden
                />
              </span>
              {/* The name gets the line to itself next to what was spent; the budget sits under it with its bar. */}
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm">
                <span className="max-w-full truncate">{r.name}</span>
                {r.over && (
                  <span className="shrink-0 text-xs whitespace-nowrap text-(--p-warn)">
                    {formatINR(r.spent - r.budget)} over
                  </span>
                )}
              </span>
              <span className="font-medium whitespace-nowrap">
                {formatINR(r.spent)}
              </span>
              <div className="col-[2/4] -mt-1 flex min-w-0 items-center gap-3">
                {/* No budget, nothing to measure against: skip the bar rather than show an empty one. */}
                <div
                  className={cn(
                    "h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-(--p-track)",
                    r.budget <= 0 && "invisible",
                  )}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${r.pct}%`,
                      background: r.over ? "var(--p-accent)" : r.color,
                    }}
                  />
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs whitespace-nowrap text-(--p-fg3)">
                  {r.budget > 0 && <span>of</span>}
                  <AmountEdit
                    value={r.budget}
                    label={`${r.name} budget`}
                    emptyText="Set budget"
                    onSave={(amount) =>
                      save.mutateAsync({ categoryId: r.id, amount })
                    }
                  />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* ───────────────────────────── transactions ───────────────────────────── */

/** The latest few spends of the viewed month; the full list lives on /transactions. */
export function RecentTransactions({
  data,
  limit = 7,
}: {
  data: DashboardData;
  limit?: number;
}) {
  const openModal = useUI((s) => s.openModal);
  const onDelete = useDeleteSpend();
  const catBy = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const list = data.transactions.slice(0, limit);

  return (
    <section aria-label="Recent transactions" className="flex min-w-0 flex-col">
      <SectionHeader
        title="Recent"
        right={
          <Link
            href={`/transactions?from=${monthRange(data.month).start}&to=${monthRange(data.month).end}`}
            className="-my-2 flex min-h-10 items-center gap-1 py-2 text-[13px] font-medium text-(--p-fg2) transition-colors hover:text-(--p-ink)"
          >
            View all
            {data.transactions.length > limit
              ? ` ${data.transactions.length}`
              : ""}
            <i className="ri-arrow-right-line text-[15px]" aria-hidden />
          </Link>
        }
      />
      <Panel className="flex-1">
        {list.length === 0 && (
          <EmptyState
            scene="inbox"
            title="No spends this month yet"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openModal("Spend")}
              >
                Add a spend
              </Button>
            }
          >
            <KeyHint
              keys="Press Ctrl/⌘ K on any page to add one."
              touch="Tap + on any page to add one."
            />
          </EmptyState>
        )}
        <ul>
          {list.map((t) => {
            const c = catBy.get(t.categoryId);
            return (
              <li
                key={t.id}
                className="group -mx-3 grid grid-cols-[minmax(0,1fr)_auto_68px] items-center gap-3 rounded-[14px] px-3 py-2.5 transition-colors focus-within:bg-(--p-surface2) hover:bg-(--p-surface2) max-sm:grid-cols-[minmax(0,1fr)_auto_76px] sm:grid-cols-[56px_minmax(0,1fr)_auto_68px]"
              >
                <span className="hidden text-xs text-(--p-fg3) sm:block">
                  {dayMonth(t.date)}
                </span>
                {/* Phones: the note gets the full line, with category and date underneath. */}
                <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
                  <span className="flex items-center gap-2">
                    <Chip color={c?.color ?? "#8E8E97"}>
                      {c?.name ?? "Unknown"}
                    </Chip>
                    <span className="text-xs text-(--p-fg3) sm:hidden">
                      {dayMonth(t.date)}
                    </span>
                  </span>
                  {/* No note: say so rather than repeat the category shown in the chip. */}
                  <span
                    className={cn(
                      "order-first min-w-0 truncate text-sm sm:order-none",
                      !t.note && "text-(--p-fg3)",
                    )}
                  >
                    {t.note || "No note"}
                  </span>
                </div>
                <span className="text-right font-medium">
                  {formatINR(t.amount)}
                </span>
                <div className="flex justify-end gap-0.5 transition-opacity [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
                  <Tooltip content="Edit">
                    <button
                      type="button"
                      aria-label={`Edit ${t.note || "spend"}`}
                      onClick={() =>
                        openModal("Spend", {
                          editTxId: t.id,
                          amount: t.amount,
                          categoryId: t.categoryId,
                          note: t.note,
                          date: t.date,
                        })
                      }
                      className="grid size-9 place-items-center rounded-full text-(--p-fg3) hover:bg-(--p-surface) hover:text-(--p-ink) sm:size-8"
                    >
                      <i className="ri-pencil-line text-[15px]" aria-hidden />
                    </button>
                  </Tooltip>
                  <Tooltip content="Delete">
                    <button
                      type="button"
                      aria-label={`Delete ${t.note || "spend"}`}
                      onClick={() => onDelete(t.id)}
                      className="grid size-9 place-items-center rounded-full text-(--p-fg3) hover:bg-(--p-surface) hover:text-(--p-warn) sm:size-8"
                    >
                      <i
                        className="ri-delete-bin-6-line text-[15px]"
                        aria-hidden
                      />
                    </button>
                  </Tooltip>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </section>
  );
}
