import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-gradient-to-b from-[#0A9CFF] to-[#007AFF] text-white shadow-[0_2px_10px_rgba(0,122,255,0.28)] hover:brightness-105",
        secondary:
          "bg-[#1D1D1F] text-white shadow-sm hover:bg-[#323236]",
        outline:
          "border border-slate-200/80 bg-white/75 text-traxion-ink backdrop-blur-md shadow-glass-sm hover:bg-white",
        ghost: "text-traxion-muted hover:bg-slate-200/50 hover:text-traxion-ink",
        danger:
          "bg-gradient-to-b from-[#FF453A] to-[#E12D39] text-white shadow-[0_2px_10px_rgba(225,45,57,0.24)] hover:brightness-105",
      },
      size: {
        sm: "h-9 px-3.5 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
