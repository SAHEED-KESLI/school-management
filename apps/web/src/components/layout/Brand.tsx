import { Link } from "react-router-dom";
import { School } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  tone?: "light" | "dark";
  showSubtitle?: boolean;
  subtitle?: string;
  className?: string;
}

/** Lighthouse wordmark used in sidebar, top bars and auth screens. */
export function BrandMark({ tone = "light", showSubtitle = true, subtitle = "Victoria Island, Lagos", className }: BrandMarkProps) {
  const onLight = tone === "light";
  return (
    <Link
      to="/"
      className={cn("inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald", className)}
      aria-label="Lighthouse Schools home"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald text-white shadow-[0_1px_2px_rgba(4,120,87,0.3)]">
        <School className="size-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className={cn("block text-[15px] font-bold tracking-[-0.01em]", onLight ? "text-navy" : "text-white")}>
          Lighthouse
        </span>
        {showSubtitle ? (
          <span className={cn("block text-[11px] font-medium", onLight ? "text-muted-foreground" : "text-white/60")}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
