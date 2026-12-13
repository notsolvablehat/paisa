import { useNavigate } from "react-router";
import type { ExtraMenuItem } from "../../../src/data/app-extras";
import { askToLeave } from "../screens/leave";

/** The app's version of `@/data/app-extras`: a Settings item, and sign-out that fits the mode. */

export type { ExtraMenuItem };

export function useExtraMenuItems(): ExtraMenuItem[] {
  const navigate = useNavigate();
  return [
    {
      label: "Settings",
      icon: <i className="ri-settings-3-line text-[15px]" aria-hidden />,
      onSelect: () => void navigate("/settings"),
    },
  ];
}

/**
 * "Sign out" in the avatar menu: opens a sheet that asks first and then does the leaving itself
 * (screens/leave.tsx). In phone mode there is no account to leave: "Go to start" only leaves phone
 * mode and the data stays on the phone; the sheet can erase it all instead.
 *
 * It rejects straight away on purpose: the menu then simply closes (it waits for the promise, showing
 * "Signing out", and would cover the sheet), and the header neither navigates nor resets anything.
 */
export async function signOutAndGetPath(): Promise<string> {
  askToLeave();
  throw new Error("Sign-out continues in the confirmation sheet");
}
