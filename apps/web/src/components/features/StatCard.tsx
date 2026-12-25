import { useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";

type Tone = "emerald" | "navy" | "amber" | "slate";

const toneClasses: Record<Tone, { tile: string; bar: string }> = {
  emerald: { tile: "bg-emerald-soft text-[#047857]", bar: "bg-emerald" },
  navy: { tile: "bg-navy-soft text-navy", bar: "bg-navy" },
  amber: { tile: "bg-amber-soft text-[#92400e]", bar: "bg-amber" },
  slate: { tile: "bg-muted text-slate-600", bar: "bg-slate-400" },
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
  progress?: number;
  footer?: React.ReactNode;
  className?: string;
}

export function StatCard({ label, value, hint, icon: Icon, tone = "navy", progress, footer, className }: StatCardProps) {
  const tones = toneClasses[tone];
  const rootRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const icon = iconRef.current;
      const bar = barRef.current;
      if (icon) {
        gsap.fromTo(
          icon,
          { scale: 0.6, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(2)", delay: 0.08 },
        );
      }
      if (bar && typeof progress === "number") {
        const target = Math.min(100, Math.max(0, progress));
        gsap.fromTo(bar, { width: "0%" }, { width: `${target}%`, duration: 0.9, ease: EASE_ENTER, delay: 0.15 });
      }
    },
    { scope: rootRef },
  );

  return (
    <Card ref={rootRef} className={cn("motion-lift p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span ref={iconRef} className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", tones.tile)} aria-hidden="true">
          <Icon className="size-5" />
        </span>
      </div>
      <p className="mt-1.5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-navy tabular-nums sm:text-[28px]">{value}</p>
      {hint ? <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{hint}</p> : null}
      {typeof progress === "number" ? (
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              ref={barRef}
              className={cn("h-full rounded-full", tones.bar)}
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      ) : null}
      {footer ? <div className="mt-3 text-[13px]">{footer}</div> : null}
    </Card>
  );
}