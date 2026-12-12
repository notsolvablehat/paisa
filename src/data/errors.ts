/** A data request that came back with an HTTP error (401 = signed out). Shared by the website and the app. */
export class HttpError extends Error {
  constructor(public status: number) {
    super(`Request failed (${status})`);
  }
}
