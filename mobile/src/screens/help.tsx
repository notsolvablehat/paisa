import { useState } from "react";
import { useNavigate } from "react-router";
import { NativeScreen, ScreenTitle } from "./ui";

/** Settings › Help: short answers to what people actually ask, in plain words. */

type QA = { q: string; a: React.ReactNode };

const B = ({ children }: { children: React.ReactNode }) => <span className="font-medium text-(--p-ink)">{children}</span>;

const TOPICS: { title: string; items: QA[] }[] = [
  {
    title: "The number",
    items: [
      {
        q: "What is “safe to spend today”?",
        a: (
          <>
            <p>What you can spend today and still stay inside this month&apos;s budget, with your bills and goals covered.</p>
            <p>
              paisa takes <B>the budget left this morning</B>, takes off <B>bills still due</B> this month and <B>money for goals</B>,
              and splits the rest over <B>the days left</B> (today included), rounded down to the rupee. Then it takes off{" "}
              <B>what you&apos;ve spent today</B>.
            </p>
            <p>
              A bill you pay today doesn&apos;t count against today: its money was already set aside. Overspend today and tomorrow&apos;s
              number is smaller; spend less and it grows.
            </p>
          </>
        ),
      },
      {
        q: "Why does it show “—”?",
        a: <p>There&apos;s no monthly budget yet. Tap “Set budget” on the overview and the number appears.</p>,
      },
    ],
  },
  {
    title: "Budgets",
    items: [
      {
        q: "What budgets can I set?",
        a: (
          <>
            <p>
              <B>Monthly</B>: everything you plan to spend this month. Safe to spend is worked out from it.
            </p>
            <p>
              <B>Daily</B>: a limit for a single day. paisa shows when a day goes over it.
            </p>
            <p>
              <B>Category</B>: a limit for one category, like Food or Shopping, so you see which one runs ahead.
            </p>
            <p>
              <B>Hard limit</B>: a line you never want to cross this month. paisa warns you as you get close.
            </p>
          </>
        ),
      },
      {
        q: "Does a budget carry over to next month?",
        a: <p>The amounts you set stay until you change them. What&apos;s left over doesn&apos;t roll into the next month.</p>,
      },
    ],
  },
  {
    title: "Bills and goals",
    items: [
      {
        q: "How do bills and reminders work?",
        a: (
          <>
            <p>
              Add a bill with its amount and due date, once, monthly or yearly. Until it&apos;s paid, its money is kept out of safe to
              spend.
            </p>
            <p>
              Tick it paid and paisa logs the spend for you and, for a monthly or yearly bill, adds the next one. With notifications
              on, you&apos;re reminded the day before and on the day.
            </p>
          </>
        ),
      },
      {
        q: "What are goals?",
        a: (
          <>
            <p>Something you&apos;re saving for, like a bike or a trip, with a target amount.</p>
            <p>
              <B>Putting money aside</B> for a goal doesn&apos;t move money anywhere: it marks part of this month&apos;s budget as saved.
              It comes off safe to spend like a spend would, and the goal fills up. A goal can also set aside a fixed amount each
              month.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: "Your money",
    items: [
      {
        q: "Balance or free to spend: what's the difference?",
        a: (
          <>
            <p>
              <B>Balance</B> is the money you actually have: what your bank shows. Enter it once; after that paisa adds income and
              takes off spends. Correct it any time.
            </p>
            <p>
              <B>Saved for goals</B> is the money you&apos;ve put aside for goals. It stays in your account; paisa just keeps it
              marked.
            </p>
            <p>
              <B>Free to spend</B> is your balance minus what&apos;s saved for goals: the money that isn&apos;t promised to anything.
              Safe to spend today is different: it comes from your budget, not your bank.
            </p>
          </>
        ),
      },
    ],
  },
  {
    title: "Storage and privacy",
    items: [
      {
        q: "Phone mode or an account?",
        a: (
          <>
            <p>
              <B>Just on this phone</B>: no account. Everything stays in paisa on this phone and works offline. Nobody else has a copy,
              so export a backup now and then.
            </p>
            <p>
              <B>With an account</B>: your data is kept on paisa&apos;s server, the same on the website and the app, and you can log in
              on a new phone.
            </p>
            <p>Switch any time in Settings › Storage &amp; backup; your data comes with you.</p>
          </>
        ),
      },
      {
        q: "How do backups work?",
        a: (
          <p>
            Storage &amp; backup › Export saves a file with everything. Keep a copy somewhere safe (email it to yourself, or a cloud
            drive). Restore reads it back onto this phone. There&apos;s also a spreadsheet (CSV) export of your spends and income.
          </p>
        ),
      },
      {
        q: "Who can see my data?",
        a: (
          <>
            <p>
              In phone mode, only this phone: paisa sends nothing anywhere, and reminders are worked out on the phone. Anyone holding
              your unlocked phone can open the app, so turn on App lock in Settings.
            </p>
            <p>
              With an account, it&apos;s on paisa&apos;s server, used only to run paisa. No ads, no trackers, never sold. Sending a message
              from Contact goes to paisa&apos;s server too.
            </p>
          </>
        ),
      },
      {
        q: "How do I remove everything?",
        a: (
          <p>
            Phone mode: Storage &amp; backup › Erase everything on this phone. With an account: Settings › Delete account removes it
            from the server.
          </p>
        ),
      },
    ],
  },
];

function Item({ qa }: { qa: QA }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 py-3.5 text-left"
      >
        <span className="min-w-0 flex-1 text-[15px] font-medium">{qa.q}</span>
        <i
          className={`ri-arrow-down-s-line text-[20px] text-(--p-fg3) transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && <div className="grid gap-2.5 pb-4 text-[14px] leading-relaxed text-(--p-fg2)">{qa.a}</div>}
    </div>
  );
}

export function HelpScreen() {
  const navigate = useNavigate();
  return (
    <NativeScreen back={-1}>
      <ScreenTitle title="Help" subtitle="Short answers to what people ask most." />
      <div className="pb-8">
        {TOPICS.map((t) => (
          <section key={t.title} className="mb-6">
            <h2 className="mb-1 text-[13px] font-medium tracking-wide text-(--p-fg3) uppercase">{t.title}</h2>
            <div className="divide-y divide-(--p-line)">
              {t.items.map((qa) => (
                <Item key={qa.q} qa={qa} />
              ))}
            </div>
          </section>
        ))}
        <button
          type="button"
          onClick={() => void navigate("/contact")}
          className="mt-2 flex w-full items-center gap-3 rounded-[var(--radius-panel)] border border-(--p-line) bg-(--p-surface) p-4 text-left"
        >
          <i className="ri-chat-smile-2-line text-[20px] text-(--p-fg2)" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Still stuck?</span>
            <span className="mt-0.5 block text-[13px] text-(--p-fg3)">Write to the developer. Every message is read.</span>
          </span>
          <i className="ri-arrow-right-s-line text-[22px] text-(--p-fg3)" aria-hidden />
        </button>
      </div>
    </NativeScreen>
  );
}
