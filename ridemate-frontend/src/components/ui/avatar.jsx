import * as React from "react"; // React is needed to write JSX
import { cn } from "../../lib/utils"; // Merges class names and resolves Tailwind conflicts
import { getInitials } from "../../lib/format"; // Turns a user into initials such as "PP"

// Circle sizes: sm = 36px (lists), md = 44px (request rows), lg = 56px (profiles)
const sizes = {
  sm: "h-9 w-9 text-[13px]",
  md: "h-11 w-11 text-sm",
  lg: "h-14 w-14 text-base",
};

// Shows the user's photo when there is one, otherwise their initials on a soft indigo circle
const Avatar = ({ person, size = "md", className }) => {
  const picture = person?.profilePicture; // Optional photo URL from the backend
  return (
    <span
      aria-hidden="true" // Decorative: the name is always printed next to it
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 font-semibold text-indigo-800", // Circle look
        sizes[size], // Size chosen by the caller
        className // Any extra classes from the caller
      )}
    >
      {picture ? (
        <img src={picture} alt="" className="h-full w-full object-cover" /> // Photo fills the circle
      ) : (
        getInitials(person) // Fallback: initials
      )}
    </span>
  );
};

export { Avatar }; // Used by rides, requests, bookings and the navbar
