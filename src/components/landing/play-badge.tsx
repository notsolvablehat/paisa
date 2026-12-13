import { PLAY_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Google's "Get it on Google Play" badge, drawn inline (not hotlinked): black rounded rectangle with a
 * grey keyline, the four-colour Play logo, "GET IT ON" over "Google Play". Proportions follow the
 * official 135 × 40 English badge; keep it black in both themes, as the brand guidelines ask.
 */
export function PlayBadge({
  className,
  height = 48,
}: {
  className?: string;
  height?: number;
}) {
  return (
    <a
      href={PLAY_URL}
      aria-label="Get it on Google Play"
      className={cn(
        "inline-block shrink-0 rounded-[8px] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--p-accent)",
        className,
      )}
      style={{ height }}
    >
      <svg
        viewBox="0 0 135 40"
        className="h-full w-auto"
        aria-hidden
        focusable="false"
      >
        <rect width="135" height="40" rx="5" fill="#000" />
        <rect
          x="0.5"
          y="0.5"
          width="134"
          height="39"
          rx="4.5"
          fill="none"
          stroke="#A6A6A6"
        />
        {/* Play logo: blue left, green top, red bottom, yellow right. */}
        <g strokeLinejoin="round">
          <path d="M10.4 7.8 20.3 20 10.4 32.2c-.25-.3-.4-.72-.4-1.25V9.05c0-.53.15-.95.4-1.25Z" fill="#4285F4" />
          <path d="M10.4 7.8c.45-.5 1.2-.55 2.05-.07L23.6 14.1 20.3 20Z" fill="#34A853" />
          <path d="M10.4 32.2c.45.5 1.2.55 2.05.07L23.6 25.9 20.3 20Z" fill="#EA4335" />
          <path d="m23.6 14.1 3.95 2.25c1.25.72 1.25 1.88 0 2.6L23.6 25.9 20.3 20Z" fill="#FBBC04" />
        </g>
        <text
          x="41"
          y="14.2"
          fill="#fff"
          fontSize="6.4"
          fontWeight="500"
          letterSpacing="0.35"
          style={{ fontFamily: "var(--font-inter), Arial, sans-serif" }}
        >
          GET IT ON
        </text>
        <text
          x="40.5"
          y="31"
          fill="#fff"
          fontSize="14.6"
          fontWeight="500"
          letterSpacing="-0.15"
          style={{ fontFamily: "var(--font-inter), Arial, sans-serif" }}
        >
          Google Play
        </text>
      </svg>
    </a>
  );
}
