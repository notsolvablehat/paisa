import { cacheLife } from "next/cache";
import { todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Wordmark } from "./wordmark";

/** This year in India. Cached for a day so static pages can include it (cacheComponents forbids a bare `new Date()`). */
async function currentYear() {
  "use cache";
  cacheLife("days");
  return todayISO().slice(0, 4);
}

/** "© 2026 paisa." for footers. */
export async function Copyright({ className }: { className?: string }) {
  const year = await currentYear();
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      © {year} <Wordmark className="text-[13px] text-(--p-fg2)" />
    </span>
  );
}
