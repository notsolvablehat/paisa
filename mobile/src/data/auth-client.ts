import { appState } from "../state";
import { api, OFFLINE } from "./remote";

/**
 * The app's version of `@/lib/auth-client`, with the same call shapes the sign-in and sign-up forms use.
 * It talks to the paisa server's better-auth endpoints and keeps the bearer token instead of a cookie.
 *
 * A plain sign-in switches the app to server mode. A sign-in started to copy the account onto the phone
 * (`pending: "import"`) or to upload the phone's data (`pending: "upload"`) leaves the mode alone; the
 * import or upload screen takes over from there.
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
  const s = appState();
  await s.update({
    token,
    user: { name: json.user.name, email: json.user.email },
    ...(s.pending ? {} : { mode: "remote" as const }),
  });
  return { data: { user: json.user }, error: null };
}

export const signIn = {
  email: (input: { email: string; password: string }) => authPost("sign-in/email", input),
};

export const signUp = {
  email: (input: { email: string; password: string; name: string }) => authPost("sign-up/email", input),
};

/** Ends the server session (best effort) and forgets the token. */
export async function signOut() {
  await api("/api/auth/sign-out", { method: "POST", body: "{}" }).catch(() => undefined);
  await appState().update({ token: null, user: null });
}

export const authClient = { signIn, signUp, signOut };
