// Small display helpers shared by the redesigned screens

// "Pia Passenger" -> "PP": first letters of first and last name for avatar circles
export const getInitials = (person) =>
  `${person?.firstName?.[0] || ''}${person?.lastName?.[0] || ''}`.toUpperCase() || '?'; // '?' when the name is missing

// "Pia Passenger": full display name of a user object
export const fullName = (person) =>
  `${person?.firstName || ''} ${person?.lastName || ''}`.trim(); // trim() drops the space if a part is missing

// "7:15 AM": clock time of an ISO date-time string, empty when there is no value
export const formatTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : '';

// "Mon, 30 Nov": short day label built by hand because browsers disagree on the comma
export const formatDay = (iso) => {
  if (!iso) return ''; // Nothing to format
  const date = new Date(iso); // Parse the ISO string
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' }); // "Mon"
  const month = date.toLocaleDateString('en-GB', { month: 'short' }); // "Nov"
  return `${weekday}, ${date.getDate()} ${month}`; // "Mon, 30 Nov"
};

// 167 -> "2h 47m"; 45 -> "45m"; empty for missing or invalid values
export const formatDuration = (minutes) => {
  if (!minutes || minutes <= 0) return ''; // No duration known
  const hours = Math.floor(minutes / 60); // Whole hours
  const rest = Math.round(minutes % 60); // Leftover minutes
  if (hours === 0) return `${rest}m`; // Under an hour
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`; // "2h" or "2h 47m"
};

// "5m ago", "3h ago", "2d ago": how long ago something happened
export const timeAgo = (iso) => {
  const minutes = Math.max(0, Math.floor((new Date() - new Date(iso)) / 60000)); // Whole minutes since then
  if (minutes < 1) return 'just now'; // Less than a minute
  if (minutes < 60) return `${minutes}m ago`; // Under an hour
  const hours = Math.floor(minutes / 60); // Whole hours
  if (hours < 24) return `${hours}h ago`; // Under a day
  return `${Math.floor(hours / 24)}d ago`; // Days
};

// "1 seat" / "2 seats": picks singular or plural
export const seatsLabel = (count) => `${count} seat${count === 1 ? '' : 's'}`;
