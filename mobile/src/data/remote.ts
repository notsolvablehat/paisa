import { HttpError } from "@/data/errors";
import { appState, SERVER_URL } from "../state";

/** Calls to the paisa API in server mode, with the bearer token from app sign-in. */

export const OFFLINE = "Can't reach paisa. Check your internet connection and try again.";
/** The phone is online but paisa's servers didn't answer, or refused the app. */
export const UNREACHABLE = "Couldn't connect to paisa's servers. Try again in a moment.";

/** A failed fetch: no network at all, or a server that couldn't be reached. */
const networkError = () => new Error(navigator.onLine === false ? OFFLINE : UNREACHABLE);

export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const { token } = appState();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  try {
    return await fetch(`${SERVER_URL}${path}`, { ...init, headers, cache: "no-store" });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw networkError();
  }
}

export async function apiJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await api(path, init);
  if (!res.ok) throw new HttpError(res.status);
  return res.json() as Promise<T>;
}
