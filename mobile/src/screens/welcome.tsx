import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/arc/button/button";
import { Logo } from "@/components/dashboard/primitives";
import { APP_HOME } from "@/lib/site";
import { localMonthlyBudget } from "../db/local";
import { useApp } from "../state";
import { Note } from "./shell";
import { FooterLink, NativeScreen, OptionCard, Sheet } from "./ui";

/**
 * First launch: three intro slides you swipe through, then "Get started" asks how to use paisa
 * (only on this phone, or with an account). People with an account go to log in instead.
 */

const card = "rounded-[20px] border border-(--p-line) bg-(--p-surface)";

function SafeToSpendArt() {
  return (
    <div className="flex w-full flex-col items-center gap-3.5">
      <div className="flex flex-wrap justify-center gap-1.5">
        {["Budget left", "− Bills due", "− Goals", "÷ Days left"].map((c) => (
          <span key={c} className="rounded-full border border-(--p-line) px-2.5 py-1 text-xs text-(--p-fg2)">
            {c}
          </span>
        ))}
      </div>
      <div className={`${card} w-[260px] p-[22px] text-center`}>
        <div className="text-[13px] text-(--p-fg3)">Safe to spend today</div>
        <div className="mt-1 font-display text-[48px] leading-none tracking-[-0.04em]">₹1,250</div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-(--p-line)">
          <div className="h-full w-[38%] bg-(--p-accent)" />
        </div>
        <div className="mt-2 text-left text-xs text-(--p-fg3)">38% of the month&apos;s budget used</div>
      </div>
    </div>
  );
}

function Row({ icon, title, meta, amount, muted }: { icon: string; title: string; meta: string; amount: string; muted?: boolean }) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <span className="grid size-[34px] place-items-center rounded-[10px] bg-(--p-surface2) text-(--p-fg2)">
        <i className={`${icon} text-[17px]`} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <div className="mt-0.5 text-xs text-(--p-fg3)">{meta}</div>
      </div>
      <div className={`text-sm font-medium ${muted ? "text-(--p-fg3)" : ""}`}>{amount}</div>
    </div>
  );
}

function BillsGoalsArt() {
  return (
    <div className={`${card} w-full py-1.5`}>
      <Row icon="ri-notification-3-line" title="Rent" meta="Due 1 Jan · reminds you 3 days before" amount="₹12,000" />
      <div className="mx-3.5 h-px bg-(--p-line)" />
      <Row icon="ri-check-line" title="Phone bill" meta="Paid 4 Dec" amount="₹649" muted />
      <div className="mx-3.5 h-px bg-(--p-line)" />
      <div className="px-3.5 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-[34px] place-items-center rounded-[10px] bg-(--p-surface2) text-(--p-fg2)">
            <i className="ri-flag-line text-[17px]" aria-hidden />
          </span>
          <div className="flex-1">
            <div className="text-sm font-medium">New bike</div>
            <div className="mt-0.5 text-xs text-(--p-fg3)">₹2,000 set aside each month</div>
          </div>
          <div className="text-sm font-medium">40%</div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--p-line)">
          <div className="h-full w-[40%] bg-(--p-pos)" />
        </div>
      </div>
    </div>
  );
}

function ChoiceArt() {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex w-full gap-3">
        <div className="flex flex-1 flex-col gap-2.5 rounded-[20px] border border-(--p-accent) bg-(--p-surface) px-3.5 py-[18px]">
          <i className="ri-smartphone-line text-[26px] text-(--p-accent)" aria-hidden />
          <div className="text-sm font-medium">On this phone</div>
          <div className="text-xs leading-[1.45] text-(--p-fg3)">No account. Works offline.</div>
        </div>
        <div className={`${card} flex flex-1 flex-col gap-2.5 px-3.5 py-[18px]`}>
          <i className="ri-cloud-line text-[26px] text-(--p-fg2)" aria-hidden />
          <div className="text-sm font-medium">In your account</div>
          <div className="text-xs leading-[1.45] text-(--p-fg3)">Same data on the website.</div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-[13px] text-(--p-fg3)">
        <i className="ri-arrow-left-right-line text-[15px]" aria-hidden /> Move between them any time
      </div>
    </div>
  );
}

const SLIDES = [
  {
    art: <SafeToSpendArt />,
    title: "Know what you can spend today",
    body: "Set a monthly budget. paisa takes off bills still due and money for goals, and gives you one number for today.",
  },
  {
    art: <BillsGoalsArt />,
    title: "Bills and goals, already counted",
    body: "Reminders before bills are due, and money set aside for what you're saving for.",
  },
  {
    art: <ChoiceArt />,
    title: "Your money, kept your way",
    body: "Keep everything private on this phone, or sync it with a paisa account.",
  },
];

export function WelcomeScreen() {
  const navigate = useNavigate();
  const update = useApp((s) => s.update);
  const track = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [choice, setChoice] = useState<"phone" | "account">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goTo = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const onContinue = async () => {
    if (choice === "account") {
      setSheet(false);
      await update({ pending: null });
      void navigate("/sign-up");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Creates the phone's database before the first screen needs it. Coming back to phone mode
      // with a budget already set skips the budget step.
      const budget = await localMonthlyBudget();
      await update({ mode: "local", pending: null, token: null, user: null });
      void navigate(budget > 0 ? APP_HOME : "/first-budget", { replace: true });
    } catch (err) {
      console.error(err);
      setError("Couldn't set up storage on this phone. Close the app and try again.");
      setBusy(false);
    }
  };

  const current = SLIDES[slide];
  const last = slide === SLIDES.length - 1;
  return (
    <NativeScreen
      left={<Logo />}
      top={
        // Nothing left to skip on the last slide: "Get started" is the way on.
        !last && (
          <button type="button" onClick={() => setSheet(true)} className="px-3 py-2.5 text-[15px] font-medium text-(--p-fg2)">
            Skip
          </button>
        )
      }
      footer={
        <>
          <Button size="lg" className="w-full" onClick={() => setSheet(true)}>
            Get started
          </Button>
          <FooterLink
            onClick={async () => {
              await update({ pending: null });
              void navigate("/sign-in");
            }}
          >
            I already have an account
          </FooterLink>
        </>
      }
    >
      {/* The picture starts just under the top bar with its words right below (a picture centred in a
          tall box left a big empty space above it). The box is as tall as the tallest picture, so the
          words don't move while swiping; any spare room sits above the dots. */}
      <div className="flex min-h-0 flex-1 flex-col gap-7 pt-5 pb-2">
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            setSlide(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="-mx-6 flex flex-none snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          aria-roledescription="carousel"
        >
          {SLIDES.map((s, i) => (
            <div
              key={s.title}
              className="flex w-full flex-none snap-center items-center justify-center px-6"
              aria-hidden={i !== slide}
            >
              {s.art}
            </div>
          ))}
        </div>
        <div className="flex-none">
          <h1 className="font-display text-[30px] leading-[1.12] font-normal tracking-[-0.035em]">{current.title}</h1>
          <p className="mt-2.5 min-h-[68px] text-[15px] leading-normal text-(--p-fg2)">{current.body}</p>
        </div>
      </div>
      <div className="flex-none">
        <div className="mt-2 mb-1 flex h-6 items-center justify-between">
          <div className="flex items-center gap-1.5" aria-label={`Slide ${slide + 1} of ${SLIDES.length}`}>
            {SLIDES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${i === slide ? "w-[22px] bg-(--p-accent)" : "w-1.5 bg-(--p-lineStrong)"}`}
              />
            ))}
          </div>
          {slide < SLIDES.length - 1 && (
            <button type="button" onClick={() => goTo(slide + 1)} className="py-2 pl-3 text-[15px] font-medium text-(--p-fg2)">
              Next
            </button>
          )}
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="How do you want to use paisa?">
        <div role="radiogroup" className="mt-4 mb-4 grid gap-2.5">
          <OptionCard selected={choice === "phone"} onSelect={() => setChoice("phone")} icon="ri-smartphone-line" title="Just on this phone">
            No account needed. Private, and works offline. Export a backup now and then.
          </OptionCard>
          <OptionCard selected={choice === "account"} onSelect={() => setChoice("account")} icon="ri-cloud-line" title="With a paisa account">
            Synced with the website and backed up on paisa&apos;s servers.
          </OptionCard>
        </div>
        {error && (
          <div className="mb-3">
            <Note tone="warn">{error}</Note>
          </div>
        )}
        <p className="mb-4 text-center text-[13px] text-(--p-fg3)">You can switch later in Storage &amp; backup.</p>
        <Button size="lg" className="w-full" loading={busy} onClick={() => void onContinue()}>
          Continue
        </Button>
      </Sheet>
    </NativeScreen>
  );
}
