import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/lib/auth-client";

/**
 * The few places the website and the Android app differ inside shared screens. The app swaps this
 * module (see mobile/vite.config.mts): it adds a "Settings" menu item, and in phone mode
 * "sign out" opens storage settings instead (there is no login on the phone).
 */

export type ExtraMenuItem = { label: string; icon: ReactNode; onSelect: () => void };

/** Extra items for the avatar menu. The website has one: deleting the account. */
export function useExtraMenuItems(): ExtraMenuItem[] {
  const router = useRouter();
  return [
    {
      label: "Delete account",
      icon: <i className="ri-delete-bin-line" aria-hidden />,
      onSelect: () => router.push("/delete-account"),
    },
  ];
}

/** Signs out and returns where to go next. */
export async function signOutAndGetPath(): Promise<string> {
  await signOut();
  return "/sign-in";
}
