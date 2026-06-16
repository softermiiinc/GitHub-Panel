import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs-tight font-medium tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-sapphire-800 dark:bg-warm-100 text-warm-50 dark:text-sapphire-800",
        secondary: "border-transparent bg-warm-100 dark:bg-sapphire-800 text-warm-600 dark:text-warm-300",
        destructive: "border-transparent bg-danger-50 dark:bg-danger-950 text-danger-600 dark:text-danger-500",
        outline: "border-warm-200 dark:border-sapphire-700 text-warm-600 dark:text-warm-300",
        success: "border-transparent bg-success-50 dark:bg-success-950 text-success-600 dark:text-success-500",
        warning: "border-transparent bg-caution-50 dark:bg-caution-950 text-caution-600 dark:text-caution-500",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
