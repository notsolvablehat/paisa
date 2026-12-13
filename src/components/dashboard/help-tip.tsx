"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/arc/popover/popover";
import { cn } from "@/lib/utils";
import { TapOrClick } from "./primitives";

/**
 * "What is this?" next to a label: a small (?) that opens a short note on tap or click (not on
 * hover, so it works on phones). Esc or a tap outside closes it. The texts live in HELP below so
 * the app speaks with one voice; pass `topic`, or your own `title` and `children`.
 */
export function HelpTip({
  topic,
  title,
  children,
  align = "start",
  side = "bottom",
  className,
}: {
  topic?: HelpTopic;
  title?: string;
  children?: React.ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
}) {
  const entry = topic ? HELP[topic] : undefined;
  const heading = title ?? entry?.title ?? "";
  const body = children ?? entry?.body;
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`What is ${heading.toLowerCase()}?`}
        className={cn(
          // 32px to tap, drawn as a 16px icon; negative margins keep the label's line height.
          "-my-2 inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-full align-middle text-(--p-fg3) transition-colors hover:text-(--p-ink) focus-visible:text-(--p-ink) data-[state=open]:text-(--p-ink)",
          className,
        )}
      >
        <i className="ri-question-line text-[16px] leading-none" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        aria-label={heading}
        className="w-[min(20rem,calc(100vw-20px))]! p-4! text-left"
        // Let the reader keep their place: no focus jump into a popover with nothing to press.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="mb-1.5 text-sm font-medium text-(--p-ink)">
          {heading}
        </div>
        <div className="flex flex-col gap-2 text-[13px] leading-[1.55] font-normal tracking-normal text-pretty text-(--p-fg2)">
          {body}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A label with its help tip beside it. */
export function WithHelp({
  topic,
  children,
  className,
  align,
}: {
  topic: HelpTopic;
  children: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)}>
      {children}
      <HelpTip topic={topic} align={align} />
    </span>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p>{children}</p>;

export const HELP = {
  safe: {
    title: "Safe to spend today",
    body: (
      <>
        <P>
          Take what&apos;s left of this month&apos;s budget this morning, minus
          bills still due and money for goals, and split it over the days left
          (rounded down to the rupee). That&apos;s today&apos;s share.
        </P>
        <P>
          What you spend today comes off it. Go over, and the coming days get a
          little less.
        </P>
        <P>
          A bill you tick paid today doesn&apos;t count against today: it was
          already set aside.
        </P>
      </>
    ),
  },
  balance: {
    title: "Current balance",
    body: (
      <>
        <P>
          What&apos;s in your bank account. Enter what your bank shows once;
          after that, income you add puts it up and spends take it down.
        </P>
        <P>
          <TapOrClick /> it any time to correct it.
        </P>
      </>
    ),
  },
  saved: {
    title: "Saved for goals",
    body: (
      <P>
        Money you&apos;ve assigned to goals. It hasn&apos;t moved: it&apos;s
        still in your balance, just earmarked.
      </P>
    ),
  },
  free: {
    title: "Free to spend",
    body: (
      <P>
        Your balance minus what&apos;s saved for goals: the money that&apos;s
        yours to use without touching your savings.
      </P>
    ),
  },
  goals: {
    title: "Goals",
    body: (
      <>
        <P>
          A goal is something you&apos;re saving for: a name, a price and an
          amount to put aside each month.
        </P>
        <P>
          Assigning money earmarks it. It stays in your account, but it&apos;s
          no longer counted as free to spend.
        </P>
        <P>
          The monthly amount comes off this month&apos;s budget, so safe to
          spend leaves room for it. Pause a goal to stop that for now; what
          you&apos;ve assigned stays.
        </P>
      </>
    ),
  },
  bills: {
    title: "Reminders and bills",
    body: (
      <>
        <P>
          Bills you pay on a date: rent, a phone plan, insurance. Those still
          due this month are set aside before safe to spend is worked out.
        </P>
        <P>
          Tick one when it&apos;s paid: it&apos;s logged as a spend dated today.
          Monthly and yearly ones then get their next due date. Untick it to
          take that back.
        </P>
      </>
    ),
  },
  monthly: {
    title: "Monthly budget",
    body: (
      <P>
        What you want to spend this month, bills and goal money included. Safe
        to spend is worked out from it.
      </P>
    ),
  },
  daily: {
    title: "Daily budget",
    body: (
      <P>
        A guide for one day. Going over is flagged here and under the chart. It
        doesn&apos;t change safe to spend.
      </P>
    ),
  },
  category: {
    title: "Category budgets",
    body: (
      <P>
        An optional limit for one category this month, like Food or Shopping.
        You&apos;ll see a note when one gets close or goes over.
      </P>
    ),
  },
  hard: {
    title: "Hard limit",
    body: (
      <P>
        A line you never want to cross this month, above your budget.
        You&apos;re warned as you get near it.
      </P>
    ),
  },
  income: {
    title: "Income",
    body: (
      <>
        <P>
          Money coming in: salary, freelance work, a loan. It adds to your
          balance.
        </P>
        <P>
          It doesn&apos;t change safe to spend, which works from your budget. A
          loan also adds a reminder for each repayment.
        </P>
      </>
    ),
  },
  chart: {
    title: "Spending chart",
    body: (
      <>
        <P>
          Day and Week show this month, with a line at your average so far.
          Month and Year compare with earlier ones; the green line is income.
        </P>
        <P>
          <TapOrClick /> or drag across the chart to read each bar.
        </P>
      </>
    ),
  },
} satisfies Record<string, { title: string; body: React.ReactNode }>;

export type HelpTopic = keyof typeof HELP;
