"use client";

import { useSyncExternalStore } from "react";

/** Mouse-and-keyboard screens; touch screens (and the Android app) don't match. Same rule as the CSS hover gate. */
const QUERY = "(hover: hover) and (pointer: fine)";

const subscribe = (cb: () => void) => {
  const q = window.matchMedia(QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};

/** True when keyboard shortcut hints make sense. False on the server, so nothing about keys is promised before we know. */
export function useFinePointer(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
