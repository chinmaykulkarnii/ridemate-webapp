import * as React from "react"; // forwardRef lets forms focus the input
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts

// Text input matching the design: 48px tall, 10px corners, slate border, indigo focus ring
const Input = React.forwardRef(({ className, type, ...props }, ref) => (
  <input
    type={type} // text, number, date, ...
    className={cn(
      "flex h-12 w-full rounded-[10px] border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/30 disabled:cursor-not-allowed disabled:opacity-50",
      className // Callers can shrink it, e.g. h-11 w-20 for the seat editor
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input"; // Readable name in React dev tools

export { Input };
