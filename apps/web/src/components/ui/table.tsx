import { useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";

export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="relative w-full">
      <table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  const ref = useRef<HTMLTableSectionElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const rows = ref.current ? Array.from(ref.current.children) : [];
      if (rows.length === 0) return;
      // Opacity-only (transform on <tr> is unreliable cross-browser).
      gsap.fromTo(
        rows,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.4, ease: EASE_ENTER, stagger: 0.03, clearProps: "all" },
      );
    },
    { scope: ref },
  );

  return <tbody ref={ref} data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableFooter({ className, ...props }: ComponentProps<"tfoot">) {
  return <tfoot data-slot="table-footer" className={cn("border-t bg-muted/50 font-medium", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn("border-b border-border/80 transition-colors duration-[120ms] hover:bg-muted/45", className)}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-11 whitespace-nowrap px-3 text-left align-middle text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("px-3 py-3 align-middle text-foreground", className)} {...props} />;
}

export function TableCaption({ className, ...props }: ComponentProps<"caption">) {
  return <caption data-slot="table-caption" className={cn("mt-3 text-xs text-muted-foreground", className)} {...props} />;
}
