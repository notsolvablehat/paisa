# paisa on Google Play: listing and forms

Everything to paste into Play Console. Character limits are Google's; the texts below fit them (27, 78 and about 2,200 characters).

## Main store listing

**App name** (30 max)

```
paisa: Daily Budget Tracker
```

**Short description** (80 max)

```
Know what's safe to spend today. An expense tracker that never reads your SMS.
```

**Full description** (4000 max)

```
paisa turns your monthly budget into one number: what's safe to spend today.

Set how much you want to spend this month. paisa takes off the bills that are still due and the money you're setting aside for goals, then splits what's left over the days remaining. Spend less today and tomorrow's number goes up. Spend more and it goes down. No spreadsheets, no guessing.

PRIVATE BY DESIGN
• paisa never reads your SMS. No bank linking, no contacts, no location.
• Keep everything on your phone only, with no account at all. Or sign in to use the same data on the website and the app.
• No ads. No tracking. Your money data is never sold or shared.
• Lock the app with your fingerprint, face or screen lock.

LOG A SPEND IN SECONDS
• Tap + from any screen, type the amount, pick a category. Done.
• Long-press the paisa icon for Add spend and Add income shortcuts.
• Swipe a spend to edit or delete it. Undo if you change your mind.
• A home-screen widget shows what's safe to spend today.

BILLS THAT REMIND YOU
• Add rent, your phone plan, a subscription or an EMI once.
• Get a reminder the day before and on the day.
• Tick it as paid: it's logged as a spend and the next due date is set for you.

SAVE WITHOUT MOVING MONEY
• Set money aside for a goal: a trip, a phone, an emergency fund.
• It stays in your account but isn't counted as free to spend, so today's number already leaves room for it.
• Get a nudge at 25%, 50%, 75% and when it's fully funded.

BUDGETS THAT WARN YOU EARLY
• A monthly budget, category budgets and a daily budget.
• A heads-up when you've used 80% of the month's budget.
• An optional daily reminder to log what you spent, skipped on days you already have.

SEE WHERE IT WENT
• Spending by day, week, month or year, and by category.
• Search every spend, bill and goal. Filter and total any date range.

YOUR DATA, YOUR CALL
• Export a backup to a file any time, and restore it on another phone.
• Move between phone-only and your account whenever you like.
• Delete your account and all of its data from Settings.

Made for India, in rupees. Light and dark themes that follow your phone.

Notifications are worked out on your phone from your own data and stay off until you turn them on.
```

**App category:** Finance
**Tags:** Budget, Expense tracker, Personal finance, Money manager (pick the closest Play offers)
**Contact email:** your public support email (also shown on the privacy page; set `NEXT_PUBLIC_CONTACT_EMAIL` on Vercel)
**Website:** https://paisa.mohammedyaseenagha.in
**Privacy policy:** https://paisa.mohammedyaseenagha.in/privacy

## Graphics

| Asset | Size | Where |
|---|---|---|
| App icon | 512×512 PNG | `store/icon-512.png` |
| Feature graphic | 1024×500 PNG | `store/feature-graphic.png` |
| Phone screenshots | 1080×1920, 2 to 8 | `store/screenshots/` |

Screenshots, in upload order (captions are drawn on each image):

1. `1-overview.png`: Know what's safe to spend today
2. `2-storage.png`: Your data stays on your phone (No SMS reading. No bank linking.)
3. `3-transactions.png`: Every spend in one place
4. `4-reminders.png`: Bills that remind you
5. `5-settings.png`: Reminders you control

They're 1080×1920, made from demo data (not anyone's real account).

## App content forms

**Privacy policy:** https://paisa.mohammedyaseenagha.in/privacy

**Ads:** No, the app has no ads.

**App access:** Some features need an account, but phone mode needs none. Say "All functionality is available without special access": reviewers can tap "Keep it on this phone". If Google asks for a login anyway, make a separate test account; never give them your own.

**Content rating (IARC questionnaire):** Category "Utility, productivity, communication or other". Answer No to violence, sexual content, language, controlled substances, gambling and user-to-user communication. No data is shared with other users. Expected rating: Everyone / 3+.

**Target audience:** 18 and over. Not designed for children.

**News app:** No.

**Financial features declaration:** paisa is a personal budgeting and expense-tracking tool. It does not offer loans, banking, payments, investments, insurance or crypto. Pick the option for budgeting / personal finance management, or "My app doesn't provide any financial features" if Play doesn't list budgeting.

**Government app:** No. **Health:** No.

**Account deletion:**
- In the app: Settings › Delete account.
- Web link: https://paisa.mohammedyaseenagha.in/delete-account

## Data safety form

Collected only when someone creates an account (server mode or the website). Phone mode sends nothing.

| Data type | Collected | Shared | Optional? | Purpose |
|---|---|---|---|---|
| Personal info › Name | Yes | No | Optional (only with an account) | Account management |
| Personal info › Email address | Yes | No | Optional | Account management |
| Financial info › Other financial info (spends, income, bills, goals you type in) | Yes | No | Optional | App functionality |
| Device or other IDs (IP address and device type on each sign-in session) | Yes | No | Optional | Fraud prevention, security |

- **Encrypted in transit:** Yes (HTTPS).
- **People can ask for their data to be deleted:** Yes, in the app and at /delete-account.
- **Not collected:** SMS, contacts, location, photos, files (backups go only where the person saves them), app activity, analytics, advertising IDs.
- Vercel and Neon host the data, and Resend sends password-reset emails. Google treats these as service providers, not "sharing".

## Closed test: message for testers

```
Hi! I built paisa, a budgeting app that tells you what's safe to spend today, and it never reads your SMS.

Before it goes on the Play Store, Google needs 12 people to test it for 14 days. Could you help?

1. Open this link on your Android phone and tap "Become a tester": <OPT-IN LINK>
2. Install paisa from the Play Store link on that page.
3. Keep it installed for 14 days. Logging a spend or two a day would be amazing.

Tell me anything that's confusing or broken. Thank you!
```

## Making the images again

With `npm run mobile:dev` running, from `code/store`:

```
PW=<playwright-core path from AGENTS.md> node tools/capture.cjs <raw-dir>   # demo data in a throwaway browser, then app screens
cd <raw-dir>/.. && PW=... node tools/compose.cjs <code/store>               # captions, feature graphic, icon (reads ./raw)
```
