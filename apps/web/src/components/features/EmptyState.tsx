import { useRef } from "react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      if (rootRef.current) {
        gsap.fromTo(
          rootRef.current,
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE_ENTER, clearProps: "all" },
        );
      }
      if (iconRef.current) {
        gsap.fromTo(
          iconRef.current,
          { scale: 0.5, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.4, ease: "back.out(2)", delay: 0.05 },
        );
      }
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/35 px-5 py-10 text-center",
        className,
      )}
    >
      <span
        ref={iconRef}
        className="flex size-12 items-center justify-center rounded-full bg-white text-muted-foreground shadow-[var(--shadow-card)]"
        aria-hidden="true"
      >
        <Icon className="size-6" />
      </span>
      <h3 className="mt-3 text-[15px] font-semibold text-navy">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}