import { Reveal } from "./motion";
import { PlayBadge } from "./play-badge";

/**
 * Landing section for the Android app and its phone mode (no account; data stays on the phone).
 * Copy must stay true to the app (mobile/src/screens/welcome.tsx) and the privacy policy.
 */

const POINTS = [
  {
    icon: "ri-user-forbid-line",
    title: "No account, no sign-up",
    body: "Open the app and start. There's no email or password to give.",
  },
  {
    icon: "ri-wifi-off-line",
    title: "Your data stays on your phone",
    body: "Phone mode stores your entries in the app and works offline. They're never sent to paisa's servers.",
  },
  {
    icon: "ri-cloud-line",
    title: "Or sync with the website",
    body: "Sign in to see the same numbers here. You can move between the two any time.",
  },
];

export function AndroidSection() {
  return (
    <section
      id="android"
      aria-labelledby="android-title"
      className="mx-auto max-w-[1160px] scroll-mt-20 px-5 pb-[clamp(56px,8vw,112px)] sm:px-8"
    >
      <div className="grid items-center gap-10 rounded-[28px] border border-(--p-line) bg-(--p-surface) p-[clamp(24px,5vw,56px)] md:grid-cols-[1.15fr_1fr] md:gap-12">
        <Reveal>
          <p className="text-[12px] font-semibold tracking-[.12em] text-(--p-accent) uppercase">
            Android app
          </p>
          <h2
            id="android-title"
            className="mt-3 font-display text-[clamp(30px,4.4vw,46px)] leading-[1.05] font-normal tracking-[-.035em] text-balance"
          >
            The most private paisa lives on your phone
          </h2>
          <p className="mt-4 max-w-[500px] text-[16px] leading-[1.6] text-pretty text-(--p-fg2)">
            The same safe-to-spend number, bills and goals, in an app. Choose
            &ldquo;Just on this phone&rdquo; and everything you enter is kept on
            your phone only. Export a backup whenever you like.
          </p>
          <ul className="mt-7 grid gap-4">
            {POINTS.map((p) => (
              <li key={p.title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--p-accentTint) text-(--p-accent)">
                  <i className={`${p.icon} text-[17px]`} aria-hidden />
                </span>
                <span>
                  <span className="block text-[15px] font-medium">
                    {p.title}
                  </span>
                  <span className="block text-[14px] leading-[1.55] text-(--p-fg2)">
                    {p.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <PlayBadge height={52} />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <PhonePicture />
        </Reveal>
      </div>
    </section>
  );
}

/** The app's first-run choice, drawn as a phone (decorative). */
function PhonePicture() {
  const option =
    "flex items-start gap-3 rounded-[16px] border px-3.5 py-3 text-left";
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[290px]">
      <div className="rounded-[44px] border border-(--p-lineStrong) bg-[#111210] p-2.5 shadow-(--p-shadow-floating)">
        <div className="relative flex aspect-[9/18.5] flex-col overflow-hidden rounded-[36px] bg-(--p-bg)">
          <div className="mx-auto mt-2.5 h-5 w-20 rounded-full bg-[#111210]" />
          {/* What the app shows behind the sheet */}
          <div className="px-5 pt-6">
            <div className="text-[11px] text-(--p-fg3)">
              Safe to spend today
            </div>
            <div className="font-display text-[34px] leading-none font-light tracking-[-.05em] tabular-nums">
              <span className="mr-0.5 text-[.45em] text-(--p-fg3)">₹</span>
              1,250
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--p-track)">
              <div className="h-full w-[58%] rounded-full bg-(--p-accent)" />
            </div>
          </div>
          <div className="absolute inset-0 bg-(--p-scrim)" />
          {/* The choice sheet */}
          <div className="absolute inset-x-0 bottom-0 rounded-t-[26px] bg-(--p-surface) px-4 pt-3 pb-5">
            <div className="mx-auto h-1 w-9 rounded-full bg-(--p-lineStrong)" />
            <div className="mt-3 text-[15px] font-medium tracking-[-.01em]">
              How do you want to use paisa?
            </div>
            <div className="mt-3 grid gap-2">
              <div
                className={`${option} border-(--p-accent) bg-(--p-accentTint)/40`}
              >
                <i className="ri-smartphone-line mt-0.5 text-[18px] text-(--p-accent)" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-medium">
                    Just on this phone
                  </span>
                  <span className="block text-[11px] leading-[1.4] text-(--p-fg3)">
                    No account needed. Private, and works offline.
                  </span>
                </span>
                <span className="mt-0.5 grid size-4 place-items-center rounded-full border-[5px] border-(--p-accent) bg-(--p-surface)" />
              </div>
              <div className={`${option} border-(--p-line)`}>
                <i className="ri-cloud-line mt-0.5 text-[18px] text-(--p-fg2)" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-medium">
                    With a paisa account
                  </span>
                  <span className="block text-[11px] leading-[1.4] text-(--p-fg3)">
                    Synced with the website.
                  </span>
                </span>
                <span className="mt-0.5 size-4 rounded-full border border-(--p-lineStrong)" />
              </div>
            </div>
            <div className="mt-3.5 grid h-10 place-items-center rounded-full bg-(--p-primary) text-[13px] font-medium text-(--p-onPrimary)">
              Continue
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
