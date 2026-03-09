import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

/* ─── Phase 0 Button System ───────────────────────────────────────────────────
   Two primary variants (Stripe/Robinhood standard):
   - default:     Filled violet — the ONE primary CTA per viewport
   - ghost:       Transparent + violet text — secondary actions
   
   Kept for compatibility:
   - outline:     Violet border + violet text (shadcn compat, maps to ghost visually)
   - destructive: Red — errors and dangerous actions only
   - secondary:   Subtle gray — tertiary actions
   - link:        Text only — inline links
   
   One size: h-10 (40px), 13px semibold, 8px radius
   Press feedback: whileTap scale(0.95) via framer-motion (Apple physicality)
   ─────────────────────────────────────────────────────────────────────────── */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] text-[13px] font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-1 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        /* Primary — filled violet, one per viewport */
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_1px_3px_rgba(0,0,0,0.06)] hover:shadow-[0_4px_12px_rgba(124,58,237,0.25)]",
        /* Destructive — red, dangerous actions only */
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        /* Outline — violet border + violet text (secondary actions) */
        outline:
          "border border-primary bg-transparent text-primary hover:bg-accent dark:bg-transparent dark:border-primary dark:hover:bg-accent/30",
        /* Secondary — subtle gray (tertiary actions) */
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        /* Ghost — transparent + violet text (secondary actions, cleanest) */
        ghost:
          "bg-transparent text-primary hover:bg-accent dark:hover:bg-accent/30",
        /* Link — inline text link */
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-[6px] gap-1.5 px-3 text-[12px] has-[>svg]:px-2.5",
        lg: "h-11 rounded-[10px] px-6 text-[14px] has-[>svg]:px-4",
        icon: "size-10",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  if (asChild) {
    return (
      <Slot
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }

  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...(props as React.ComponentProps<typeof motion.button>)}
    />
  );
}

export { Button, buttonVariants };
