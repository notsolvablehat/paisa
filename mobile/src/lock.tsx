import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { BiometryType, NativeBiometric } from "@capgo/capacitor-native-biometric";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Logo } from "@/components/dashboard/primitives";
import { useSettings } from "./settings-store";

/**
 * App lock: when it's on, paisa asks for a fingerprint, face or the phone's screen lock on opening,
 * and again after a minute in the background. Turned on and off in Settings.
 */

const AWAY_MS = 60_000;

/** Fingerprint, face, or the phone's PIN, pattern or password. */
export async function verify(reason: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!Capacitor.isNativePlatform()) return { ok: true };
  try {
    const { isAvailable } = await NativeBiometric.isAvailable({ useFallback: true });
    if (!isAvailable) return { ok: false, message: "Set up a fingerprint, face unlock or screen lock on your phone first." };
    await NativeBiometric.verifyIdentity({
      title: "Unlock paisa",
      reason,
      allowedBiometryTypes: [
        BiometryType.FINGERPRINT,
        BiometryType.FACE_AUTHENTICATION,
        BiometryType.IRIS_AUTHENTICATION,
        BiometryType.DEVICE_CREDENTIAL,
      ],
    });
    return { ok: true };
  } catch {
    return { ok: false, message: "Not unlocked." };
  }
}

export function LockGate({ children }: { children: React.ReactNode }) {
  const { loaded, load, lock } = useSettings();
  // Locked at launch only if the lock was already on; turning it on in Settings doesn't lock you out.
  // Null until the saved setting is read, so the app isn't drawn (even for a frame) before the lock.
  const [locked, setLocked] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const awayAt = useRef<number | null>(null);
  const asking = useRef(false);

  useEffect(() => {
    void load().then(() => setLocked(useSettings.getState().lock));
  }, [load]);

  /** Shows the system prompt; resolves when it's answered. */
  const ask = useCallback(() => {
    if (asking.current) return Promise.resolve();
    asking.current = true;
    return verify("Confirm it's you to see your money.").then((r) => {
      asking.current = false;
      setError(r.ok ? null : r.message);
      if (r.ok) setLocked(false);
    });
  }, []);

  // Ask straight away when the app opens locked.
  useEffect(() => {
    if (loaded && lock && locked) void ask();
  }, [loaded, lock, locked, ask]);

  useEffect(() => {
    const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) awayAt.current = Date.now();
      else if (awayAt.current && Date.now() - awayAt.current > AWAY_MS && useSettings.getState().lock && !asking.current) setLocked(true);
    });
    return () => void sub.then((h) => h.remove());
  }, []);

  if (!loaded || locked === null) return null;
  return (
    <>
      {children}
      {lock && locked && <LockScreen error={error} onUnlock={() => void ask()} />}
    </>
  );
}

/** Covers the app (which stays mounted underneath, so nothing in progress is lost). */
function LockScreen({ error, onUnlock }: { error: string | null; onUnlock: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-6 bg-(--p-bg) px-8 text-center">
      <Logo />
      <div className="grid gap-2">
        <i className="ri-lock-2-line text-[32px] text-(--p-fg2)" aria-hidden />
        <p className="text-[15px] text-(--p-fg2)">paisa is locked</p>
        {error && <p className="text-[13px] text-(--p-fg3)">{error}</p>}
      </div>
      <Button size="lg" onClick={onUnlock}>
        Unlock
      </Button>
    </div>
  );
}
