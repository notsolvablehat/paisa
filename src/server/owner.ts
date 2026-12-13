import "server-only";
import { getSessionUser } from "./session";

/** Whoever reads the contact messages: the emails in OWNER_EMAILS (comma-separated). */
export function isOwnerEmail(email: string): boolean {
  const owners = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return owners.includes(email.toLowerCase());
}

/** The signed-in owner, or null for anyone else (signed out included). */
export async function getOwner() {
  const user = await getSessionUser();
  return user && isOwnerEmail(user.email) ? user : null;
}
