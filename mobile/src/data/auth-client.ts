import { clearPhoneExtras } from "../phone-extras";
import { appState } from "../state";
import { api, OFFLINE } from "./remote";

/**
 * The app's version of `@/lib/auth-client`, with the same call shapes the sign-in and sign-up forms use.
 * It talks to the paisa server's better-auth endpoints and keeps the bearer token instead of a cookie.
 *
 * Signing in only stores the token and the user. The screen that asked decides what comes next:
 * server mode, copying the account onto the phone, or uploading the phone's data into it.
 */

type AuthResult = { data: { user: { name: string; email: string } } | null; error: { message: string } | null };

async function authPost(path: string, body: unknown): Promise<AuthResult> {
  let res: Response;
  try {
    res = await api(`/api/auth/${path}`, { method: "POST", body: JSON.stringify(body) });
  } catch (err) {
    return { data: null, error: { message: (err as Error)?.message || OFFLINE } };
  }
  const json = (await res.json().catch(() => null)) as
    | { token?: string; user?: { name: string; email: string }; message?: string }
    | null;
  if (!res.ok || !json?.user) {
    return { data: null, error: { message: json?.message ?? "Could not sign you in" } };
  }
  const token = res.headers.get("set-auth-token") ?? json.token ?? null;
  if (!token) return { data: null, error: { message: "Signed in, but the server sent no session. Try again." } };
  await appState().update({ token, user: { name: json.user.name, email: json.user.email } });
  return { data: { user: json.user }, error: null };
}

export const signIn = {
  email: (input: { email: string; password: string }) => authPost("sign-in/email", input),
};

export const signUp = {
  email: (input: { email: string; password: string; name: string }) => authPost("sign-up/email", input),
};

/** Ends the server session (best effort) and forgets the token, and the account's reminders and widget number. */
export async function signOut() {
  await api("/api/auth/sign-out", { method: "POST", body: "{}" }).catch(() => undefined);
  const leaving = appState().mode === "remote";
  await appState().update({ token: null, user: null });
  if (leaving) await clearPhoneExtras();
}

/**
 * Deletes the paisa account and everything in it on the server, after checking the password.
 * The phone forgets the login; data in phone mode is not touched. Returns an error message, or null.
 */
export async function deleteAccount(password: string): Promise<string | null> {
  let res: Response;
  try {
    res = await api("/api/auth/delete-user", { method: "POST", body: JSON.stringify({ password }) });
  } catch (err) {
    return (err as Error)?.message || OFFLINE;
  }
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
    return json?.code === "INVALID_PASSWORD" ? "That password isn't right." : (json?.message ?? "Couldn't delete the account. Try again.");
  }
  const leaving = appState().mode === "remote";
  await appState().update({ token: null, user: null });
  if (leaving) await clearPhoneExtras();
  return null;
}

export const authClient = { signIn, signUp, signOut };
