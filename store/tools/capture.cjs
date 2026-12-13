/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
// Seeds demo data into a fresh phone-mode app (its own temporary browser profile) and captures screens.
const { chromium } = require(process.env.PW);
const OUT = process.argv[2];
const BASE = "http://localhost:5173";
const SRC = "/@fs/Users/mohammed.yaseen/Minee/paisa/code/src";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 3, colorScheme: "dark", isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("CapacitorStorage.paisa.app", JSON.stringify({ mode: "local", token: null, user: null, pending: null }));
    const s = JSON.parse(localStorage.getItem("CapacitorStorage.paisa.settings") || "{}");
    s.notify = { asked: true, on: true, daily: true, dailyAt: "21:00", bills: true, billsAt: "09:00", budget: true, goals: true };
    s.lock = s.lock ?? true;
    localStorage.setItem("CapacitorStorage.paisa.settings", JSON.stringify(s));
  });
  await page.goto(BASE + "/overview");
  await page.waitForTimeout(4000);

  await page.evaluate(async (SRC) => {
    const { localDb } = await import("/src/db/local.ts");
    const { exportData, importData } = await import(SRC + "/core/transfer.ts");
    const { LOCAL_USER_ID } = await import(SRC + "/core/db.ts");
    const db = await localDb();
    const b = await exportData(db, LOCAL_USER_ID);
    const cat = (re) => b.data.categories.find((c) => re.test(c.name))?.id ?? b.data.categories[0].id;
    const rs = (n) => Math.round(n * 100);
    b.data.settings = { ...(b.data.settings || {}), monthlyBudget: rs(42000), dailyBudget: rs(1500), hardLimit: rs(50000), balanceAdjustment: rs(48000), balanceSetAt: "2026-10-01T00:00:00.000Z" };
    const food = cat(/food|dining|eat/i), groc = cat(/grocer/i), trans = cat(/transport|travel|fuel/i), shop = cat(/shop/i), fun = cat(/entertain|fun|leisure/i), bills = cat(/bill|util/i), health = cat(/health|medic/i);
    const spends = [
      ["2026-12-01", 2340, groc, "Monthly groceries"], ["2026-12-01", 180, food, "Chai and samosa"], ["2026-12-02", 420, trans, "Uber to office"],
      ["2026-12-03", 640, food, "Lunch with team"], ["2026-12-04", 1299, shop, "Running shoes (sale)"], ["2026-12-05", 90, food, "Filter coffee"],
      ["2026-12-06", 1850, fun, "Movie night"], ["2026-12-07", 560, groc, "Vegetables"], ["2026-12-08", 300, trans, "Metro card top-up"],
      ["2026-12-09", 450, health, "Pharmacy"], ["2026-12-10", 720, food, "Biryani"], ["2026-12-11", 260, trans, "Auto"],
      ["2026-12-12", 999, shop, "Phone cover"], ["2026-12-13", 340, food, "Lunch"], ["2026-12-13", 60, trans, "Metro"],
    ];
    const nov = [];
    for (let d = 1; d <= 30; d++) {
      const day = `2026-11-${String(d).padStart(2, "0")}`;
      nov.push([day, 150 + ((d * 137) % 900), [food, groc, trans, shop, fun][d % 5], ""]);
    }
    b.data.transactions = [...nov, ...spends].map(([occurredOn, amt, categoryId, note], i) => ({ id: "t" + i, categoryId, amount: rs(amt), note, occurredOn, billId: null }));
    b.data.incomes = [
      { id: "i1", source: "Salary", amount: rs(85000), note: "December salary", receivedOn: "2026-12-01" },
      { id: "i2", source: "Freelance", amount: rs(12000), note: "Logo design", receivedOn: "2026-12-09" },
      { id: "i3", source: "Salary", amount: rs(85000), note: "November salary", receivedOn: "2026-11-01" },
    ];
    b.data.bills = [
      ["Rent", 18000, "2027-01-05", "Monthly"], ["Electricity", 1420, "2026-12-18", "Monthly"], ["Broadband", 799, "2026-12-20", "Monthly"],
      ["Netflix", 649, "2026-12-22", "Monthly"], ["Phone plan", 399, "2026-12-27", "Monthly"], ["Car insurance", 8200, "2027-03-14", "Yearly"],
    ].map(([name, amt, dueOn, recurrence], i) => ({ id: "b" + i, seriesId: "s" + i, name, amount: rs(amt), dueOn, recurrence, categoryId: bills }));
    b.data.goals = [
      { id: "g1", name: "Goa trip", target: rs(40000), monthly: rs(5000), pausedAt: null, deletedAt: null, deleteReason: null },
      { id: "g2", name: "Emergency fund", target: rs(100000), monthly: rs(5000), pausedAt: null, deletedAt: null, deleteReason: null },
    ];
    b.data.goalContributions = [
      { id: "c1", goalId: "g1", amount: rs(15000), contributedOn: "2026-11-02", note: "" },
      { id: "c2", goalId: "g2", amount: rs(42000), contributedOn: "2026-10-02", note: "" },
    ];
    await importData(db, LOCAL_USER_ID, b, { replace: true });
  }, SRC);

  const hide = `button[aria-label="Open Tanstack query devtools"], .tsqd-parent-container { display: none !important; }`;
  const shot = async (path, name, prep) => {
    await page.goto(BASE + path);
    await page.addStyleTag({ content: hide });
    await page.waitForTimeout(3500);
    if (prep) await prep();
    await page.screenshot({ path: `${OUT}/${name}.png` });
  };
  await shot("/overview", "1-overview");
  const toList = async () => {
    await page.evaluate(() => {
      const t = document.querySelector(".list-table");
      if (t) window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 150);
    });
    await page.waitForTimeout(800);
  };
  await shot("/transactions", "3-transactions", toList);
  await shot("/reminders", "4-reminders", toList);
  await shot("/storage", "2-storage");
  await shot("/settings", "5-settings");
  await shot("/welcome", "0-welcome");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
