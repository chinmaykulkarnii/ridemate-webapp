import * as React from "react"; // React is needed to write JSX
import { cva } from "class-variance-authority"; // Builds class strings from named variants
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts

// Every badge is a small pill with 13px semibold text
const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold leading-none",
  {
    variants: {
      // Colour meaning: indigo = info, green = good, amber = needs attention, red = bad, slate = neutral
      variant: {
        default: "bg-indigo-50 text-indigo-800", // Neutral information
        success: "bg-green-100 text-green-800", // Confirmed
        warning: "bg-amber-100 text-amber-800", // Pending / needs a reply
        destructive: "bg-red-100 text-red-800", // Declined / cancelled
        secondary: "bg-slate-100 text-slate-600", // Quiet label (vehicle, "No requests yet")
      },
    },
    defaultVariants: { variant: "default" }, // Used when no variant is passed
  }
);

// A <span> (not a <div>) so a badge can sit inside text and paragraphs
const Badge = ({ className, variant, ...props }) => (
  <span className={cn(badgeVariants({ variant }), className)} {...props} />
);

export { Badge, badgeVariants }; // Export both so the classes can be reused
