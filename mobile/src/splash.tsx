import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { useEffect, useState } from "react";

/**
 * The launch animation, played once when the app starts (design: "paisa splash screens" canvas,
 * Rings light/dark). Android's own launch screen is a plain background of the same colour, so it
 * hands over without a jump:
 *
 *   icon rises from the bottom (0–.5s) → its ring fills (.4–.8s) and the dot pops (.8s)
 *   → three rings grow out of it (.75–1.6s) → green and coral dots pop off the middle ring (~1.5s)
 *   → the corner blobs slide in (1.8–2.45s) → "paisa" pops in under the icon (2.3–2.7s) → fades.
 *
 * It sits over the app while it loads, so nothing waits on it. Reduce motion shows the finished
 * frame briefly instead. Keyframes and colours are in styles.css (`.ls-*`).
 */

const PLAY_MS = 2950;
const STILL_MS = 700;
const FADE_MS = 300;

/** Light or dark, as next-themes will pick it (its saved choice, else the phone's setting). */
function isDark(): boolean {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // Storage unavailable: follow the phone.
  }
  if (saved === "dark") return true;
  if (saved === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function LaunchSplash() {
  const [dark] = useState(isDark);
  const [phase, setPhase] = useState<"play" | "out" | "gone">("play");

  useEffect(() => {
    // Android's own launch screen is the same plain colour: drop it now, so the animation shows from its start.
    if (Capacitor.isNativePlatform()) void SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => undefined);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hold = still ? STILL_MS : PLAY_MS;
    const out = setTimeout(() => setPhase("out"), hold);
    const gone = setTimeout(() => setPhase("gone"), hold + FADE_MS);
    return () => {
      clearTimeout(out);
      clearTimeout(gone);
    };
  }, []);

  if (phase === "gone") return null;
  return (
    <div className="ls" data-dark={dark || undefined} data-out={phase === "out" || undefined} aria-hidden>
      <div className="ls-blob ls-warm" />
      <div className="ls-blob ls-cool" />
      <div className="ls-c">
        <div className="ls-ring ls-r3" />
        <div className="ls-ring ls-r2" />
        <div className="ls-ring ls-r1" />
        <div className="ls-pop ls-green" />
        <div className="ls-pop ls-coral" />
        <svg className="ls-icon" width="96" height="96" viewBox="0 0 256 256">
          <rect className="ls-tile" x="1" y="1" width="254" height="254" rx="57" strokeWidth="2" />
          <circle className="ls-track" cx="128" cy="128" r="70" fill="none" strokeWidth="22" />
          <circle
            className="ls-arc"
            cx="128"
            cy="128"
            r="70"
            fill="none"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray="330 110"
          />
          <circle className="ls-dot" cx="177.5" cy="78.5" r="11" />
        </svg>
        <div className="ls-word">
          paisa
          <span />
        </div>
      </div>
    </div>
  );
}
