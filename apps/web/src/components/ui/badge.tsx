import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-navy text-white",
        navy: "border-navy/15 bg-navy-soft text-navy",
        success: "border-emerald/25 bg-emerald-soft text-[#065f46]",
        warning: "border-amber/30 bg-amber-soft text-warning-foreground",
        destructive: "border-destructive/20 bg-danger-soft text-destructive",
        outline: "border-border bg-white text-muted-foreground",
        muted: "border-transparent bg-muted text-muted-foreground",
        emerald: "border-transparent bg-emerald text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends ComponentProps<"span">, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
