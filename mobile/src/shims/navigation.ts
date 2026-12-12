import { useMemo } from "react";
import { useLocation, useNavigate, useSearchParams as useRouterSearchParams } from "react-router";

/** next/navigation for the app, on top of react-router. Only what paisa's screens use. */

type NavOptions = { scroll?: boolean };

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      // Next.js options such as { scroll: false } have no meaning here and are ignored.
      push: (...[href]: [href: string, opts?: NavOptions]) => void navigate(href),
      replace: (...[href]: [href: string, opts?: NavOptions]) => void navigate(href, { replace: true }),
      back: () => void navigate(-1),
      forward: () => void navigate(1),
      // Server components don't exist here; React Query refetches data on its own.
      refresh: () => {},
      prefetch: () => {},
    }),
    [navigate],
  );
}

export function usePathname(): string {
  return useLocation().pathname;
}

export function useSearchParams(): URLSearchParams {
  return useRouterSearchParams()[0];
}

/** Server-only helpers some shared modules import; they never run in the app. */
export function unstable_rethrow(): void {}
export function redirect(path: string): never {
  throw new Error(`redirect(${path}) is not available in the app`);
}
export function notFound(): never {
  throw new Error("notFound() is not available in the app");
}
