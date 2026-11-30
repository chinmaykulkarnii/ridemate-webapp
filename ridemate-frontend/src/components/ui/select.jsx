import * as React from "react"; // forwardRef lets forms focus the select
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts

// Drop-down matching the Input: 48px tall, 10px corners, slate border, indigo focus ring
const Select = React.forwardRef(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-12 w-full rounded-[10px] border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/30 disabled:cursor-not-allowed disabled:opacity-50",
      className // Callers can adjust the size
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select"; // Readable name in React dev tools

export { Select };
