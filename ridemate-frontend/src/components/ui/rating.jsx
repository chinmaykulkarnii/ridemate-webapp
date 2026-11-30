import * as React from "react"; // React is needed to write JSX
import { Star } from "lucide-react"; // Star icon
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts

// "★ 4.9 (58)" for rated users, or a plain label such as "New driver" when nobody has rated them yet
const Rating = ({ average, count, emptyLabel = "No ratings yet", className }) => {
  const hasRatings = count > 0 && typeof average === "number"; // Only show a score when real ratings exist
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm text-slate-600", className)}>
      {hasRatings && <Star className="h-3.5 w-3.5 fill-amber-600 text-amber-600" aria-hidden="true" />}
      {hasRatings ? `${average.toFixed(1)} (${count})` : emptyLabel}
    </span>
  );
};

export { Rating }; // Used next to driver and passenger names
