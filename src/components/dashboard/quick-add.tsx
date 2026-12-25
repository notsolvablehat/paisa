"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton } from "@/components/arc/action-button/action-button";
import { Button } from "@/components/arc/button/button";
import { DatePicker } from "@/components/arc/date-picker/date-picker";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Input } from "@/components/arc/input/input";
import { MoneyInput } from "@/components/arc/money-input/money-input";
import { MorphSelect } from "@/components/arc/morph-select/morph-select";
import {
  addBill,
  addIncome,
  addSpend,
  addSplitSpend,
  contributeToGoal,
  createCategory,
  updateIncome,
  updateSpend,
} from "@/server/actions";
import { useAction } from "@/hooks/use-dashboard";
import { useFinePointer } from "@/hooks/use-fine-pointer";
import {
  CUSTOM_COLORS,
  CUSTOM_ICONS,
  INCOME_SOURCES,
  RECURRENCES,
  SOURCE_META,
  type IncomeSource,
  type Recurrence,
} from "@/lib/constants";
import {
  addDays,
  addMonthsToDate,
  dayMonth,
  parseISO,
  toISO,
} from "@/lib/dates";
import { formatINR, MAX_PAISE, splitEvenly } from "@/lib/money";
import { categoryForName } from "@/lib/finance";
import type { DashboardData } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useUI, type Mode } from "@/stores/ui";
import { Segmented } from "./primitives";

const MODES = [
  "Spend",
  "Income",
  "Goal contribution",
  "Reminder",
] as const satisfies readonly Mode[];
const MODE_LABELS: Record<Mode, string> = {
  Spend: "Spend",
  Income: "Income",
  "Goal contribution": "Goal",
  Reminder: "Reminder",
};

/** ISO "2026-11-07" ⇄ local Date at midnight (no timezone drift). */
const isoToDate = (iso: string) => {
  const { y, m, d } = parseISO(iso);
  return new Date(y, m - 1, d);
};
const dateToIso = (dt: Date) =>
  toISO({ y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() });

export function QuickAdd({ data }: { data: DashboardData }) {
  const modal = useUI((s) => s.modal);
  const closeModal = useUI((s) => s.closeModal);
  const editingSpend = Boolean(modal.prefill.editTxId);
  const editingIncome = Boolean(modal.prefill.editIncomeId);
  // The shortcut only means something with a keyboard; touch screens and the app get no hint.
  const keys = useFinePointer();

  return (
    <Dialog open={modal.open} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent
        title={
          editingSpend
            ? "Edit spend"
            : editingIncome
              ? "Edit income"
              : "Quick add"
        }
        description={
          editingSpend || editingIncome || !keys
            ? undefined
            : "Ctrl/⌘ K opens this from anywhere."
        }
        // Pinned near the top like a command palette, so switching tabs grows the dialog downwards
        // instead of moving the tabs. With a mouse on a tall screen, overflow stays visible so dropdown
        // lists aren't clipped, except while a long part (loan, new category) is open. On touch screens
        // it always scrolls (with the buttons pinned to its bottom): phones lose height to the status
        // and gesture bars, and visible overflow there pushed the buttons out of the dialog.
        className="mt-[max(16px,min(10dvh,96px))]! mb-auto! w-[min(calc(100vw-32px),560px)]! max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-max(16px,min(10dvh,96px))-16px)]! [@media(min-height:800px)_and_(pointer:fine)]:not-has-[[data-tall]]:overflow-visible!"
        // The form focuses the amount itself; skip Radix's "first focusable" default.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <QuickAddForm key={modal.nonce} data={data} />
      </DialogContent>
    </Dialog>
  );
}

function QuickAddForm({ data }: { data: DashboardData }) {
  const { mode: initialMode, prefill } = useUI((s) => s.modal);
  const closeModal = useUI((s) => s.closeModal);
  const setGoalDialogOpen = useUI((s) => s.setGoalDialogOpen);
  const editingSpend = Boolean(prefill.editTxId);
  const editingIncome = Boolean(prefill.editIncomeId);
  const editing = editingSpend || editingIncome;

  const openGoals = data.goals.filter(
    (g) => !g.paused && g.assigned < g.target,
  );
  const defaultCat =
    prefill.categoryId ??
    data.categories.find((c) => c.name === "Food")?.id ??
    data.categories[0]?.id ??
    "";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [amount, setAmount] = useState<number | null>(prefill.amount ?? null);
  const [note, setNote] = useState(prefill.note ?? "");
  // The first is the category; more than one (only while splitting) shares the amount equally.
  const [cats, setCats] = useState(defaultCat ? [defaultCat] : []);
  const [splitting, setSplitting] = useState(false);
  const [source, setSource] = useState<IncomeSource>(
    prefill.source ?? "Salary",
  );
  const [goalId, setGoalId] = useState(
    prefill.goalId ?? openGoals[0]?.id ?? "",
  );
  // Loan repayment plan (Income → Loan). `repay` null = same as the amount borrowed.
  const [lender, setLender] = useState("");
  const [repay, setRepay] = useState<number | null>(null);
  const [count, setCount] = useState("1");
  const [firstDue, setFirstDue] = useState<string | null>(null);
  const [remName, setRemName] = useState("");
  const [remRec, setRemRec] = useState<Recurrence>("Monthly");
  // A reminder's category follows its name ("Rent" → Rent) until one is picked by hand.
  const billsCat = data.categories.find(
    (c) => c.name.toLowerCase() === "bills",
  )?.id;
  const [remCat, setRemCat] = useState<string | null>(null);
  const remCategory =
    remCat ?? categoryForName(remName, data.categories) ?? billsCat ?? "";
  const [custom, setCustom] = useState(false);
  const [cName, setCName] = useState("");
  const [cIcon, setCIcon] = useState<(typeof CUSTOM_ICONS)[number]>(
    CUSTOM_ICONS[0],
  );
  const [cColor, setCColor] = useState<(typeof CUSTOM_COLORS)[number]>(
    CUSTOM_COLORS[0],
  );
  const [date, setDate] = useState<string | null>(prefill.date ?? null);
  const [error, setError] = useState<string | undefined>();
  const amountRef = useRef<HTMLInputElement>(null);

  const nameRef = useRef<HTMLInputElement>(null);

  // Typing should go straight into the amount, like a command palette (a reminder starts with its name).
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      (initialMode === "Reminder" ? nameRef : amountRef).current?.focus(),
    );
    return () => cancelAnimationFrame(id);
  }, [initialMode]);

  const effectiveDate =
    date ?? (mode === "Reminder" ? addDays(data.today, 7) : data.today);
  // Editing a loan changes only the entry itself: its repayment reminders were set up when it was added.
  const isLoan = mode === "Income" && source === "Loan" && !editingIncome;
  const noGoals = mode === "Goal contribution" && openGoals.length === 0;
  const nInstalments = Number(count);
  const instalment =
    repay ??
    (amount && nInstalments > 0 ? Math.ceil(amount / nInstalments) : null);
  const loanFirstDue = firstDue ?? addMonthsToDate(effectiveDate, 1);

  const spend = useAction(addSpend, { success: "Spend added" });
  const splitSpend = useAction(addSplitSpend, {
    success: (_, i) => ({
      title: "Spend added",
      description: `${formatINR(i.amount)} split between ${i.categoryIds.length} categories`,
    }),
  });
  const edit = useAction(updateSpend, { success: "Changes saved" });
  const editInc = useAction(updateIncome, { success: "Changes saved" });
  const inc = useAction(addIncome, {
    success: (_, i) =>
      !i.loan
        ? "Income added"
        : i.loan.count === 1
          ? "Loan added with a repayment reminder"
          : `Loan added with ${i.loan.count} repayment reminders`,
  });
  const contrib = useAction(contributeToGoal, {
    success: (r) =>
      r.capped
        ? `Only ${formatINR(r.applied)} was needed — goal fully funded`
        : "Assigned to goal",
  });
  const bill = useAction(addBill, { success: "Reminder added" });
  const newCat = useAction(createCategory, { success: "Category created" });
  const pending =
    spend.isPending ||
    splitSpend.isPending ||
    edit.isPending ||
    editInc.isPending ||
    inc.isPending ||
    contrib.isPending ||
    bill.isPending;

  const categoryItems = useMemo(
    () =>
      data.categories.map((c) => ({
        value: c.id,
        label: c.name,
        icon: <i className={c.icon} style={{ color: c.color }} aria-hidden />,
      })),
    [data.categories],
  );

  const shares =
    amount && amount >= cats.length && cats.length > 1
      ? splitEvenly(amount, cats.length)
      : null;
  const toggleCat = (id: string) => {
    setCats((now) =>
      now.includes(id) ? now.filter((c) => c !== id) : [...now, id],
    );
    setError(undefined);
  };

  async function save() {
    if (pending) return;
    setError(undefined);
    if (!amount || amount <= 0) return setError("Enter an amount");
    const n = note.trim();
    if (mode === "Spend") {
      if (!cats.length) return setError("Pick a category");
      if (amount < cats.length)
        return setError("That amount is too small to split");
      const input = {
        amount,
        categoryId: cats[0],
        note: n,
        date: effectiveDate,
      };
      if (cats.length > 1)
        await splitSpend.mutateAsync({
          amount,
          categoryIds: cats,
          note: n,
          date: effectiveDate,
        });
      else if (editing) await edit.mutateAsync({ ...input, id: prefill.editTxId! });
      else await spend.mutateAsync(input);
    } else if (mode === "Income" && editingIncome) {
      await editInc.mutateAsync({
        id: prefill.editIncomeId!,
        amount,
        source,
        note: n,
        date: effectiveDate,
      });
    } else if (mode === "Income") {
      if (isLoan) {
        if (
          !Number.isInteger(nInstalments) ||
          nInstalments < 1 ||
          nInstalments > 60
        )
          return setError("Instalments must be between 1 and 60");
        if (!instalment) return setError("Enter the repayment amount");
        if (loanFirstDue < effectiveDate)
          return setError("The first repayment can't be before the loan");
      }
      await inc.mutateAsync({
        amount,
        source,
        note: n,
        date: effectiveDate,
        loan: isLoan
          ? {
              instalment: instalment!,
              count: nInstalments,
              firstDue: loanFirstDue,
              name: lender.trim(),
            }
          : undefined,
      });
    } else if (mode === "Goal contribution") {
      if (!goalId) return setError("Create a goal first");
      await contrib.mutateAsync({
        goalId,
        amount,
        note: n,
        date: effectiveDate,
      });
    } else {
      const name = remName.trim() || n;
      if (!name) return setError("What is the reminder for?");
      await bill.mutateAsync({
        name,
        amount,
        dueOn: effectiveDate,
        recurrence: remRec,
        categoryId: remCategory || undefined,
      });
    }
    closeModal();
  }

  const saveLabel =
    mode === "Spend"
      ? editing
        ? "Save changes"
        : "Add spend"
      : mode === "Income"
        ? editing
          ? "Save changes"
          : "Add income"
        : mode === "Goal contribution"
          ? "Assign to goal"
          : "Add reminder";

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save().catch(() => {}); // errors are already toasted
      }}
    >
      {!editing && (
        <Segmented<Mode>
          fill
          ariaLabel="What are you adding"
          options={MODES}
          labels={MODE_LABELS}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setCustom(false);
            setError(undefined);
          }}
        />
      )}

      {/* Every tab gets the tallest one's height (Reminder), so switching tabs doesn't resize the dialog. */}
      <div
        className={cn(
          "flex flex-col",
          !editing && "min-h-[596px] sm:min-h-[513px]",
        )}
      >
        {noGoals ? (
          // Nothing to assign to yet: the only way forward is making a goal.
          <div className="flex flex-col items-start gap-3 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface2) p-4">
            <p className="text-sm text-(--p-fg2)">
              {data.goals.length === 0
                ? "You have no goals yet. Make one, like a phone or a trip, then put money towards it here."
                : "Your goals are all paused or fully funded. Make a new one to put money towards it."}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                closeModal();
                setGoalDialogOpen(true);
              }}
            >
              <i className="ri-add-line text-[16px]" aria-hidden />
              Create a goal
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {mode === "Reminder" && (
              <Input
                ref={nameRef}
                label="What is it?"
                placeholder="e.g. Rent, car insurance"
                value={remName}
                maxLength={80}
                onChange={(e) => setRemName(e.target.value)}
              />
            )}

            <MoneyInput
              ref={amountRef}
              calculator
              label="Amount"
              currency="INR"
              currencies={["INR"]}
              locale="en-IN"
              value={amount}
              onValueChange={(v) => {
                setAmount(v);
                setError(undefined);
              }}
              max={MAX_PAISE}
              quickAdd={mode === "Reminder" ? [] : [100, 500, 1000]}
              error={error}
            />

            {mode === "Spend" && (
              <div className="flex flex-col gap-2">
                {splitting ? (
                  <div data-tall className="flex flex-col gap-2">
                    <span id="split-label" className="text-sm font-medium">
                      Categories
                    </span>
                    <div
                      role="group"
                      aria-labelledby="split-label"
                      className="flex flex-wrap gap-1.5"
                    >
                      {data.categories.map((c) => {
                        const at = cats.indexOf(c.id);
                        const on = at >= 0;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleCat(c.id)}
                            className={cn(
                              "flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium",
                              on
                                ? "border-(--p-ink) bg-(--p-surface2) text-(--p-ink)"
                                : "border-(--p-line) bg-(--p-surface) text-(--p-fg2)",
                            )}
                          >
                            <i
                              className={cn(c.icon, "text-[16px]")}
                              style={{ color: c.color }}
                              aria-hidden
                            />
                            {c.name}
                            {on && shares && (
                              <span className="text-(--p-fg2) tabular-nums">
                                {formatINR(shares[at])}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-(--p-fg3)">
                      {cats.length > 1
                        ? "Split equally. Each category gets its own spend."
                        : "Pick two or more to split the amount equally."}
                    </p>
                  </div>
                ) : (
                  <MorphSelect
                    label="Category"
                    items={categoryItems}
                    value={cats[0] ?? null}
                    onValueChange={(v) => setCats([v])}
                    searchable
                    searchPlaceholder="Search categories"
                  />
                )}
                <div className="-my-2 flex flex-wrap gap-x-5">
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => {
                        // Back to one category: keep the first picked.
                        if (splitting)
                          setCats((now) =>
                            now.length
                              ? now.slice(0, 1)
                              : defaultCat
                                ? [defaultCat]
                                : [],
                          );
                        setSplitting(!splitting);
                      }}
                      className="py-2 text-[13px] font-medium text-(--p-accent) hover:underline"
                    >
                      {splitting
                        ? "Use one category"
                        : "Split between categories"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCustom(!custom)}
                    aria-expanded={custom}
                    className="py-2 text-[13px] font-medium text-(--p-accent) hover:underline"
                  >
                    {custom ? "Cancel new category" : "+ New category"}
                  </button>
                </div>
                {custom && (
                  <div
                    data-tall
                    className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface2) p-3.5"
                  >
                    <Input
                      label="Category name"
                      value={cName}
                      maxLength={40}
                      onChange={(e) => setCName(e.target.value)}
                    />
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="radiogroup"
                      aria-label="Icon"
                    >
                      {CUSTOM_ICONS.map((i) => (
                        <button
                          key={i}
                          type="button"
                          role="radio"
                          aria-label={i.replace(/^ri-|-line$/g, "")}
                          aria-checked={cIcon === i}
                          onClick={() => setCIcon(i)}
                          className={cn(
                            "grid size-9 place-items-center rounded-full border bg-(--p-surface)",
                            cIcon === i
                              ? "border-(--p-ink)"
                              : "border-(--p-line)",
                          )}
                        >
                          <i
                            className={cn(i, "text-[16px]")}
                            style={{ color: cColor }}
                            aria-hidden
                          />
                        </button>
                      ))}
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-2"
                      role="radiogroup"
                      aria-label="Colour"
                    >
                      {CUSTOM_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          role="radio"
                          aria-label={`Colour ${col}`}
                          aria-checked={cColor === col}
                          onClick={() => setCColor(col)}
                          className="size-6 rounded-full"
                          style={{
                            background: col,
                            boxShadow:
                              cColor === col
                                ? `0 0 0 2px var(--p-surface2), 0 0 0 4px ${col}`
                                : "none",
                          }}
                        />
                      ))}
                      <div className="ml-auto">
                        <ActionButton
                          type="button"
                          label="Create category"
                          pendingLabel="Creating"
                          successLabel="Created"
                          disabled={!cName.trim()}
                          onAction={async () => {
                            const id = await newCat.mutateAsync({
                              name: cName.trim(),
                              icon: cIcon,
                              color: cColor,
                            });
                            setCats((now) =>
                              splitting ? [...now, id] : [id],
                            );
                            setCName("");
                            setTimeout(() => setCustom(false), 900);
                          }}
                          onActionError={() => {}}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === "Income" && editingIncome && source === "Loan" ? (
              <p className="text-[13px] text-(--p-fg2)">
                A loan. Its repayment reminders stay as they are; change them
                under Reminders.
              </p>
            ) : (
              mode === "Income" && (
                <MorphSelect
                  label="Source"
                  // An existing entry can't become a loan here: a loan needs its repayment plan.
                  items={INCOME_SOURCES.filter(
                    (k) => !editingIncome || k !== "Loan",
                  ).map((k) => ({
                    value: k,
                    label: k,
                    icon: (
                      <i
                        className={SOURCE_META[k].icon}
                        style={{ color: SOURCE_META[k].color }}
                        aria-hidden
                      />
                    ),
                  }))}
                  value={source}
                  onValueChange={(v) => setSource(v as IncomeSource)}
                  searchable={false}
                />
              )
            )}

            {isLoan && (
              <fieldset
                data-tall
                className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-(--p-line) bg-(--p-surface2) p-3.5"
              >
                <legend className="sr-only">Repayment</legend>
                <p className="text-[13px] text-(--p-fg2)">
                  Repayment — we&apos;ll add a reminder for each instalment.
                </p>
                <Input
                  label="Lender"
                  placeholder="e.g. Bank, app or friend"
                  value={lender}
                  maxLength={60}
                  onChange={(e) => setLender(e.target.value)}
                />
                <MoneyInput
                  label="Repay per instalment"
                  currency="INR"
                  currencies={["INR"]}
                  locale="en-IN"
                  quickAdd={[]}
                  value={instalment}
                  onValueChange={setRepay}
                  max={MAX_PAISE}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Instalments (monthly)"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                  />
                  <DatePicker
                    type="button"
                    label="First repayment due"
                    value={isoToDate(loanFirstDue)}
                    onChange={(d) => d && setFirstDue(dateToIso(d))}
                    minDate={isoToDate(effectiveDate)}
                    locale="en-IN"
                    format={{ day: "numeric", month: "short", year: "numeric" }}
                  />
                </div>
                {instalment && nInstalments >= 1 && nInstalments <= 60 && (
                  <p className="text-xs text-(--p-fg3)">
                    {nInstalments === 1
                      ? `${formatINR(instalment)} due ${dayMonth(loanFirstDue)}.`
                      : `${nInstalments} × ${formatINR(instalment)}, monthly from ${dayMonth(loanFirstDue)} — ${formatINR(instalment * nInstalments)} in all.`}
                    {repay != null &&
                    amount &&
                    instalment * nInstalments > amount
                      ? ` That's ${formatINR(instalment * nInstalments - amount)} more than you borrowed.`
                      : ""}
                  </p>
                )}
              </fieldset>
            )}

            {mode === "Goal contribution" && (
              <MorphSelect
                label="Goal"
                items={openGoals.map((g) => ({
                  value: g.id,
                  label: g.name,
                  meta: `${formatINR(g.target - g.assigned)} to go`,
                  icon: <i className="ri-flag-2-line" aria-hidden />,
                }))}
                value={goalId}
                onValueChange={(v) => setGoalId(v)}
                panelWidth={360}
              />
            )}

            {mode === "Reminder" && (
              <div className="flex flex-col gap-3">
                <MorphSelect
                  label="Category"
                  items={categoryItems}
                  value={remCategory}
                  onValueChange={(v) => setRemCat(v)}
                  searchable
                  searchPlaceholder="Search categories"
                />
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium">Repeats</span>
                  <Segmented<Recurrence>
                    fill
                    className="flex-1"
                    ariaLabel="Repeats"
                    options={RECURRENCES}
                    value={remRec}
                    onChange={setRemRec}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
              <DatePicker
                type="button"
                label={mode === "Reminder" ? "Due date" : "Date"}
                value={isoToDate(effectiveDate)}
                onChange={(d) => d && setDate(dateToIso(d))}
                minDate={
                  mode === "Reminder" ? isoToDate(data.today) : undefined
                }
                maxDate={
                  mode === "Reminder" ? undefined : isoToDate(data.today)
                }
                locale="en-IN"
                format={{ day: "numeric", month: "short", year: "numeric" }}
              />
              <Input
                label="Note"
                placeholder="Optional"
                value={note}
                maxLength={120}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-(--p-line) pt-4 [@media(pointer:coarse)]:sticky [@media(pointer:coarse)]:bottom-0 [@media(pointer:coarse)]:z-10 [@media(pointer:coarse)]:-mb-6 [@media(pointer:coarse)]:bg-(--surface-raised) [@media(pointer:coarse)]:pb-6">
        {!noGoals && (
          <span className="mr-auto hidden text-xs text-(--p-fg3) [@media(hover:hover)_and_(pointer:fine)]:inline">
            Enter to save
          </span>
        )}
        <Button type="button" variant="ghost" onClick={closeModal}>
          Cancel
        </Button>
        {!noGoals && (
          <Button type="submit" loading={pending}>
            {saveLabel}
          </Button>
        )}
      </div>
    </form>
  );
}
