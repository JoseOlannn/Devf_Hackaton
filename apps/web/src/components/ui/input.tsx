import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-xs font-medium text-traxion-ink", className)}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-10 w-full rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 text-sm text-traxion-ink backdrop-blur-sm transition-all placeholder:text-slate-400 focus:border-[#0088FF] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0088FF]/15",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-10 w-full rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 text-sm text-traxion-ink backdrop-blur-sm transition-all focus:border-[#0088FF] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0088FF]/15",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
