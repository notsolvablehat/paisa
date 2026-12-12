import { useNavigate } from "react-router";
import type { ExtraMenuItem } from "../../../src/data/app-extras";
import { appState } from "../state";
import { signOut } from "./auth-client";

/** The app's version of `@/data/app-extras`: a Storage & backup item, and sign-out that fits the mode. */

export type { ExtraMenuItem };

export function useExtraMenuItems(): ExtraMenuItem[] {
  const navigate = useNavigate();
  return [
    {
      label: "Storage & backup",
      icon: <i className="ri-database-2-line text-[15px]" aria-hidden />,
      onSelect: () => void navigate("/storage"),
    },
  ];
}

/**
 * Sign out and go back to the start. In phone mode there is no account to leave: this only leaves
 * phone mode. The data stays on the phone, so choosing "Just on this phone" again picks up where it was.
 */
export async function signOutAndGetPath(): Promise<string> {
  if (appState().mode !== "local") await signOut();
  await appState().update({ mode: null, pending: null });
  return "/welcome";
}
