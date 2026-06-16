import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 ring-offset-white dark:ring-offset-sapphire-950 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-sapphire-800 text-white hover:bg-sapphire-700 dark:bg-sapphire-700 dark:hover:bg-sapphire-600 shadow-sm",
        brand: "bg-brand-500 text-sapphire-800 hover:bg-brand-600 shadow-sm font-semibold",
        destructive: "bg-danger-500 text-white hover:bg-danger-600 shadow-sm",
        outline:
          "border border-warm-200 dark:border-sapphire-700 bg-white dark:bg-sapphire-900 hover:bg-warm-50 dark:hover:bg-sapphire-800 shadow-sm",
        secondary: "bg-warm-50 dark:bg-sapphire-800 text-sapphire-800 dark:text-warm-100 hover:bg-warm-100 dark:hover:bg-sapphire-700",
        ghost: "hover:bg-warm-50 dark:hover:bg-sapphire-800 hover:text-sapphire-800 dark:hover:text-warm-100",
        link: "text-sapphire-800 dark:text-warm-100 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-lg px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
