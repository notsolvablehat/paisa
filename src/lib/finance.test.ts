import { describe, expect, it } from "vitest";
import { addMonths, addMonthsToDate, daysInMonth, diffDays, todayISO } from "./dates";
import {
  beforeStart,
  billRows,
  billsSummary,
  budgetNotes,
  buildChart,
  categoryForName,
  categoryRows,
  computeSummary,
  dailyOver,
  goalDueThisMonth,
  goalReadyBy,
  relativeDue,
} from "./finance";
import { formatINR, formatK, paiseToInput, paiseToRupees, parseRupees, parseToPaise, rupeesToPaise } from "./money";
import type { DashboardData } from "./types";

const P = rupeesToPaise;
const fmt = formatINR;

/** The scenario from the design file: 11 Nov 2026. */
function fixture(over: Partial<DashboardData> = {}): DashboardData {
  const cats = [
    { id: "rent", name: "Rent", icon: "ri-home-4-line", color: "#9390A2", budget: P(7000) },
    { id: "food", name: "Food", icon: "ri-restaurant-2-line", color: "#DE7139", budget: P(3000) },
    { id: "bills", name: "Bills", icon: "ri-file-list-3-line", color: "#57534E", budget: P(4000) },
    { id: "travel", name: "Travel", icon: "ri-plane-line", color: "#33ACFF", budget: 0 },
  ];
  const tx = (id: string, d: number, cat: string, amt: number) => ({
    id, categoryId: cat, amount: P(amt), note: "", date: `2026-11-${String(d).padStart(2, "0")}`, billId: null,
  });
  return {
    today: "2026-11-11",
    month: "2026-11",
    settings: { monthlyBudget: P(30000), dailyBudget: P(1000), hardLimit: P(34000) },
    balance: P(62400),
    balanceKnown: true,
    categories: cats,
    transactions: [tx("1", 1, "rent", 7000), tx("2", 1, "food", 420), tx("3", 10, "food", 2800), tx("4", 10, "food", 3986)],
    income: [
      { id: "i1", source: "Salary", amount: P(20000), note: "", date: "2026-11-01" },
      { id: "i2", source: "Freelance", amount: P(4000), note: "", date: "2026-11-05" },
    ],
    recentIncome: [],
    goals: [{ id: "g1", name: "MacBook", target: P(99900), monthly: P(465), assigned: P(38000), contributedInMonth: 0, paused: false }],
    bills: [
      { id: "b1", name: "Water", amount: P(180), dueOn: "2026-11-08", recurrence: "Monthly", categoryId: "bills", paid: false },
      { id: "b2", name: "Power", amount: P(1420), dueOn: "2026-11-13", recurrence: "Monthly", categoryId: "bills", paid: false },
      { id: "b3", name: "Paid one", amount: P(500), dueOn: "2026-11-02", recurrence: "Once", categoryId: "bills", paid: true },
      { id: "b4", name: "Domain", amount: P(899), dueOn: "2027-01-03", recurrence: "Yearly", categoryId: "bills", paid: false },
    ],
    history: {
      months: Array.from({ length: 12 }, (_, i) => ({ month: addMonths("2026-11", i - 11), spent: P(25000), income: P(24000) })),
      years: [
        { year: 2024, spent: P(264000), income: P(288000) },
        { year: 2025, spent: P(302000), income: P(324000) },
        { year: 2026, spent: P(280000), income: P(290000) },
      ],
      incomeBySource: [],
    },
    ...over,
  };
}

describe("money", () => {
  it("round-trips rupees and paise exactly", () => {
    expect(rupeesToPaise(14206)).toBe(1420600);
    expect(paiseToRupees(1420600)).toBe(14206);
    expect(paiseToRupees(150)).toBe(2); // half rounds away from zero
    expect(paiseToRupees(-150)).toBe(-2);
  });
  it("rejects non-integer rupees", () => {
    expect(() => rupeesToPaise(1.5)).toThrow();
  });
  it("formats Indian grouping", () => {
    expect(formatINR(P(1234567))).toBe("₹12,34,567");
    expect(formatINR(P(-500))).toBe("−₹500");
    expect(formatK(P(24300))).toBe("₹24.3k");
  });
  it("parses typed amounts", () => {
    expect(parseRupees("12,500")).toBe(12500);
    expect(parseRupees("")).toBeNull();
    expect(parseRupees("1000000000")).toBeNull();
  });
  it("parses typed amounts to paise without float error", () => {
    expect(parseToPaise("₹12,500")).toBe(1250000);
    expect(parseToPaise("0.1")).toBe(10);
    expect(parseToPaise("19.99")).toBe(1999);
    expect(parseToPaise("1.234")).toBeNull();
    expect(parseToPaise("abc")).toBeNull();
    expect(parseToPaise("")).toBeNull();
    expect(paiseToInput(1250050)).toBe("12500.50");
    expect(paiseToInput(1250000)).toBe("12500");
  });
});

describe("dates", () => {
  it("knows month lengths incl. leap years", () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 11)).toBe(30);
  });
  it("shifts months and clamps days", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonthsToDate("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsToDate("2026-11-15", 12)).toBe("2027-11-15");
  });
  it("diffs days across months", () => {
    expect(diffDays("2026-11-11", "2027-01-03")).toBe(53);
    expect(diffDays("2026-11-11", "2026-11-08")).toBe(-3);
  });
  it("computes today in the app timezone", () => {
    // 20:00 UTC on 6 Nov is already 7 Nov in India.
    expect(todayISO(new Date("2026-11-06T20:00:00Z"), "Asia/Kolkata")).toBe("2026-11-07");
  });
});

describe("safe to spend", () => {
  it("matches the design's formula", () => {
    const s = computeSummary(fixture());
    expect(s.spent).toBe(P(14206));
    expect(s.budgetLeft).toBe(P(15794));
    // Unpaid & due by month end: 180 + 1420 (paid bill & January bill excluded)
    expect(s.billsDue).toBe(P(1600));
    expect(s.goalTop).toBe(P(465));
    expect(s.daysLeft).toBe(20);
    // floor((15794 − 1600 − 465) / 20) = 686
    expect(s.safe).toBe(P(686));
    expect(s.short).toBe(0);
    expect(s.usedPct).toBe(47);
    expect(s.elapsedPct).toBe(33);
    expect(s.free).toBe(P(62400 - 38000));
  });

  it("takes today's own spends off today's number", () => {
    const d = fixture();
    // 600 spent today (not a bill): today's share stays 686, minus 600.
    const s = computeSummary({ ...d, transactions: [...d.transactions, { id: "x", categoryId: "food", amount: P(600), note: "", date: "2026-11-11", billId: null }] });
    expect(s.allowance).toBe(P(686));
    expect(s.todayDaySpent).toBe(P(600));
    expect(s.safe).toBe(P(86));
    expect(s.overToday).toBe(0);
    // 1,000 spent today: nothing left, 314 over.
    const over = computeSummary({ ...d, transactions: [...d.transactions, { id: "x", categoryId: "food", amount: P(1000), note: "", date: "2026-11-11", billId: null }] });
    expect(over.safe).toBe(0);
    expect(over.overToday).toBe(P(314));
  });

  it("doesn't count a bill paid today against today", () => {
    const d = fixture();
    // The 180 bill gets paid today: it leaves bills due and becomes a spend; today's number doesn't move.
    const paid = { ...d, bills: d.bills.map((b) => (b.amount === P(180) ? { ...b, paid: true } : b)) };
    const s = computeSummary({ ...paid, transactions: [...d.transactions, { id: "x", categoryId: "food", amount: P(180), note: "", date: "2026-11-11", billId: "b" }] });
    expect(s.safe).toBe(P(686));
  });

  it("counts money put towards goals against the month", () => {
    const d = fixture();
    const g = d.goals[0]!;
    // 200 of the 465 monthly assigned: still 465 for goals in total, so no change.
    const part = computeSummary({ ...d, goals: [{ ...g, assigned: g.assigned + P(200), contributedInMonth: P(200) }] });
    expect(part.goalsTotal).toBe(P(465));
    expect(part.safe).toBe(P(686));
    // 2,465 assigned, 2,000 beyond the monthly amount: it comes off the month. floor((15794 − 1600 − 2465) / 20) = 586
    const more = computeSummary({ ...d, goals: [{ ...g, assigned: g.assigned + P(2465), contributedInMonth: P(2465) }] });
    expect(more.goalsTotal).toBe(P(2465));
    expect(more.safe).toBe(P(586));
  });

  it("leaves paused goals out of safe to spend", () => {
    const d = fixture();
    const s = computeSummary({ ...d, goals: d.goals.map((g) => ({ ...g, paused: true })) });
    expect(s.goalTop).toBe(0);
    // floor((15794 − 1600) / 20) = 709
    expect(s.safe).toBe(P(709));
  });

  it("never goes negative", () => {
    const s = computeSummary(fixture({ settings: { monthlyBudget: P(1000), dailyBudget: P(100), hardLimit: P(2000) } }));
    expect(s.safe).toBe(0);
    // budget left 1000 − 14206 = −13206, minus bills 1600 and goals 465
    expect(s.short).toBe(P(13206 + 1600 + 465));
  });

  it("has no days left for a past month", () => {
    const s = computeSummary(fixture({ month: "2026-10", transactions: [], income: [] }));
    expect(s.phase).toBe("past");
    expect(s.daysLeft).toBe(0);
    expect(s.safe).toBe(0);
    expect(s.elapsedPct).toBe(100);
  });

  it("buckets spend by day", () => {
    const s = computeSummary(fixture());
    expect(s.daily[0]).toBe(P(7420));
    expect(s.daily[9]).toBe(P(6786));
    expect(s.todaySpent).toBe(0);
    // 11 Nov: averaged over 1–11 Nov, today included (matches the chart).
    expect(s.avgDaily).toBe(P(14206) / 11);
  });
});

describe("goals", () => {
  it("reduces this month's goal set-aside as money is assigned", () => {
    const g = { target: P(1000), assigned: P(300), monthly: P(200), contributedInMonth: P(50) };
    expect(goalDueThisMonth(g)).toBe(P(150));
  });
  it("caps the set-aside at what is left of the target", () => {
    expect(goalDueThisMonth({ target: P(1000), assigned: P(950), monthly: P(200), contributedInMonth: 0 })).toBe(P(50));
    expect(goalDueThisMonth({ target: P(1000), assigned: P(1000), monthly: P(200), contributedInMonth: 0 })).toBe(0);
  });
  it("projects a ready-by month", () => {
    expect(goalReadyBy({ target: P(99900), assigned: P(38000), monthly: P(6000) }, "2026-11")).toBe("Oct 2027");
    expect(goalReadyBy({ target: P(100), assigned: P(100), monthly: P(10) }, "2026-11")).toBe("now");
  });
});

describe("categories", () => {
  it("flags over-budget categories and hides empty unbudgeted ones", () => {
    const d = fixture();
    const rows = categoryRows(d.categories, d.transactions);
    expect(rows.map((r) => r.name)).toEqual(["Food", "Rent", "Bills"]);
    const food = rows.find((r) => r.id === "food")!;
    expect(food.over).toBe(true);
    expect(food.pct).toBe(100);
  });
});

describe("budget notes", () => {
  it("mentions a daily overspend, only in the current month", () => {
    const d = fixture({
      transactions: [{ id: "t", categoryId: "travel", amount: P(1500), note: "", date: "2026-11-11", billId: null }],
    });
    const s = computeSummary(d);
    expect(dailyOver(s, d.settings.dailyBudget)).toBe(P(500));
    expect(budgetNotes(s, [], 0, fmt, d.settings.dailyBudget)).toEqual(["Today is ₹500 over your ₹1,000 daily budget."]);
    expect(budgetNotes(s, [], 0, fmt, 0)).toEqual([]);
    const past = computeSummary({ ...d, today: "2026-12-02" });
    expect(dailyOver(past, d.settings.dailyBudget)).toBe(0);
  });
  it("says day or days to go", () => {
    const d = fixture({
      today: "2026-11-30",
      transactions: [{ id: "t", categoryId: "food", amount: P(2800), note: "", date: "2026-11-02", billId: null }],
    });
    const s = computeSummary(d);
    expect(budgetNotes(s, categoryRows(d.categories, d.transactions), 0, fmt)).toEqual([
      "Food is at 93% of its budget with 1 day to go.",
    ]);
  });
});

describe("reminder category from its name", () => {
  const cats = fixture().categories;
  it("matches a category by name or as a whole word", () => {
    expect(categoryForName("Rent", cats)).toBe("rent");
    expect(categoryForName("  house RENT ", cats)).toBe("rent");
    expect(categoryForName("Rental car", cats)).toBeUndefined();
    expect(categoryForName("Car insurance", cats)).toBeUndefined();
    expect(categoryForName("", cats)).toBeUndefined();
  });
});

describe("before the person started", () => {
  it("is only a past month before the start month", () => {
    const base = { today: "2026-12-13", startedOn: "2026-12-03" };
    expect(beforeStart({ ...base, month: "2026-11" })).toBe(true);
    expect(beforeStart({ ...base, month: "2026-12" })).toBe(false);
    expect(beforeStart({ ...base, month: "2026-11", startedOn: "2026-11-20" })).toBe(false);
    expect(beforeStart({ ...base, month: "2026-11", startedOn: undefined })).toBe(false);
  });
});

describe("bills", () => {
  it("sorts by due date and labels relative days", () => {
    const rows = billRows(fixture().bills, "2026-11-11");
    expect(rows.map((r) => r.id)).toEqual(["b3", "b1", "b2", "b4"]);
    expect(relativeDue(rows[1])).toBe("3 days overdue");
    expect(relativeDue(rows[2])).toBe("in 2 days");
    const sum = billsSummary(rows);
    expect(sum.next14).toBe(P(1420));
    expect(sum.overdue.map((b) => b.id)).toEqual(["b1"]);
    expect(sum.next?.id).toBe("b2");
  });
});

describe("chart", () => {
  it("day view: future days are empty and today is marked", () => {
    const d = fixture();
    const c = buildChart("day", d, computeSummary(d), fmt);
    expect(c.bars).toHaveLength(30);
    expect(c.bars[10].today).toBe(true);
    expect(c.bars[11].future).toBe(true);
    expect(c.bars[9].over).toBe(true);
    expect(c.scaleMax).toBe(P(3000));
    expect(c.incomeMarks.map((m) => m.index)).toEqual([0, 4]);
  });
  it("week view covers every day of the month", () => {
    const d = fixture();
    const s = computeSummary(d);
    const c = buildChart("week", d, s, fmt);
    expect(c.bars.map((b) => b.title)).toEqual(["1–7 Nov", "8–14 Nov", "15–21 Nov", "22–28 Nov", "29–30 Nov"]);
    expect(c.bars.reduce((a, b) => a + b.value, 0)).toBe(s.spent);
    // A part-week doesn't drag the average down: it's the daily average × 7.
    expect(c.average).toBe(s.avgDaily * 7);
  });
  it("month view totals 12 months", () => {
    const d = fixture();
    const c = buildChart("month", d, computeSummary(d), fmt);
    expect(c.bars).toHaveLength(12);
    expect(c.total).toBe(P(25000) * 12);
  });
});
