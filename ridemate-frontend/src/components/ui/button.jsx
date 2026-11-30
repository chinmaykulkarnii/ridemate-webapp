import * as React from "react"; // React gives us forwardRef for the ref-friendly button
import { Slot } from "@radix-ui/react-slot"; // Lets <Button asChild> style a <Link> instead of rendering a <button>
import { cva } from "class-variance-authority"; // Builds class strings from named variants
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts

// Every button shares this base: centred content, 10px corners, semibold text and a visible keyboard focus ring
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      // Colour treatments, matching the approved design
      variant: {
        default: "bg-indigo-600 text-white hover:bg-indigo-700", // Main action (Accept, Search, View ride)
        outline: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50", // Secondary action (Decline, Edit seats)
        ghost: "text-slate-700 hover:bg-slate-100", // Quiet action with no border
        soft: "bg-indigo-50 text-indigo-800 hover:bg-indigo-100", // Gentle highlight action
        destructive: "bg-red-600 text-white hover:bg-red-700", // Solid danger action
        dangerGhost: "text-red-700 hover:bg-red-50", // Quiet danger action (Cancel ride)
        link: "text-indigo-600 hover:text-indigo-700", // Looks like a text link (Message)
      },
      // Sizes: the default is 44px tall, a comfortable touch target
      size: {
        default: "h-11 px-5 text-[15px]", // Standard button
        sm: "h-10 px-4 text-sm", // Compact button for dense rows
        lg: "h-12 px-8 text-base", // Large call to action (Search)
        icon: "h-11 w-11", // Square button holding only an icon
      },
    },
    // Used when a caller does not pass variant / size
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

// The Button component: renders <button> normally, or its child element when asChild is true
const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"; // Pick the element to render
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />; // Apply the variant classes plus any extras
});
Button.displayName = "Button"; // Readable name in React dev tools

export { Button, buttonVariants }; // buttonVariants lets other code style links like buttons
