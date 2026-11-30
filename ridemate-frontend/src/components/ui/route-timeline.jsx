import * as React from "react"; // React is needed to write JSX
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts
import { formatTime, formatDuration } from "../../lib/format"; // Time and duration display helpers

// Three columns like the approved design: times | dots joined by a line | place names
const RouteTimeline = ({ departAt, arriveAt, durationMinutes, origin, destination, className }) => {
  const duration = formatDuration(durationMinutes); // "2h 47m" or empty
  return (
    <div className={cn("flex min-h-[96px] gap-3.5", className)}>
      {/* Left column: departure time, trip length, arrival time (arrival/length are skipped when unknown) */}
      <div className="flex min-w-[76px] flex-col items-end justify-between">
        <span className="text-base font-semibold text-slate-900">{formatTime(departAt)}</span>
        {duration && <span className="text-[13px] text-slate-500">{duration}</span>}
        {arriveAt && <span className="text-base font-semibold text-slate-900">{formatTime(arriveAt)}</span>}
      </div>

      {/* Middle column: hollow dot (start), connecting line, solid dot (end) */}
      <div className="flex flex-col items-center py-1.5" aria-hidden="true">
        <span className="h-3 w-3 rounded-full border-[3px] border-indigo-600 bg-white" />
        <span className="my-1 w-0.5 flex-1 bg-indigo-200" />
        <span className="h-3 w-3 rounded-full bg-indigo-600" />
      </div>

      {/* Right column: where the ride starts and ends */}
      <div className="flex min-w-0 flex-col justify-between">
        <span className="truncate text-base font-medium text-slate-900">{origin}</span>
        <span className="truncate text-base font-medium text-slate-900">{destination}</span>
      </div>
    </div>
  );
};

export { RouteTimeline }; // Used by search results, My rides and Bookings
