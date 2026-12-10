import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-slate-200/80 bg-slate-100/75 text-slate-700",
        success: "border-emerald-200/80 bg-[#E6FAF2]/85 text-[#006B47]",
        warning: "border-amber-200/80 bg-[#FFF7E6]/85 text-[#9A5B00]",
        danger: "border-red-200/80 bg-[#FEECEF]/85 text-[#B91C1C]",
        navy: "border-[#0088FF]/25 bg-[#E8F4FF]/85 text-[#005BB5]",
        signal: "border-orange-200/80 bg-[#FFF1EB]/85 text-[#B8400C]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
