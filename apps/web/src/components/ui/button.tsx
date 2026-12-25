import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// NOTE: transform-based hover/press (translate-y / scale) is intentionally
// owned by GSAP via <MotionProvider> in `src/lib/motion.tsx`. Keep colour,
// border and shadow transitions here so the two never fight over `transform`.
export const buttonVariants = cva(
  "transition-state inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(4,120,87,0.25)] hover:bg-[#036647]",
        navy: "bg-navy text-white hover:bg-[#0b2139]",
        outline: "border border-input bg-white text-navy hover:border-navy/30 hover:bg-muted/70",
        secondary: "bg-muted text-navy hover:bg-[#e6ebf1]",
        ghost: "text-navy hover:bg-muted",
        destructive: "bg-destructive text-destructive-foreground hover:bg-[#b91c1c]",
        "destructive-outline": "border border-destructive/30 bg-white text-destructive hover:bg-danger-soft",
        link: "h-auto min-h-0 rounded-sm p-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 py-2",
        sm: "h-10 px-3 text-[13px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-11",
        "icon-sm": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  const destructive = variant === "destructive" || variant === "destructive-outline";
  return (
    <Component
      className={cn(buttonVariants({ variant, size }), className)}
      {...(destructive ? { "data-motion": "calm" } : {})}
      {...props}
    />
  );
}