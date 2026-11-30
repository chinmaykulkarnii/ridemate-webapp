import React from 'react'; // React is needed to write JSX
import { Button } from '../ui/button'; // Shared button with ready-made variants
import { Badge } from '../ui/badge'; // Shared pill-shaped label

// Turns a date string into a short relative label such as "5m ago"
const timeAgo = (dateString) => {
  const minutes = Math.max(0, Math.floor((new Date() - new Date(dateString)) / 60000)); // Whole minutes since the request
  if (minutes < 60) return `${minutes}m ago`; // Under an hour: show minutes
  const hours = Math.floor(minutes / 60); // Whole hours
  if (hours < 24) return `${hours}h ago`; // Under a day: show hours
  return `${Math.floor(hours / 24)}d ago`; // Otherwise show days
};

// First letters of first and last name, used inside the avatar circle (e.g. "Pia Passenger" -> "PP")
const initialsOf = (person) =>
  `${person.firstName?.[0] || ''}${person.lastName?.[0] || ''}`.toUpperCase();

// Rating text the driver uses to judge a passenger; brand-new users have no ratings yet
const ratingLabel = (person) =>
  person.totalRatings > 0
    ? `⭐ ${person.averageRating.toFixed(1)} (${person.totalRatings})` // Average and how many ratings it is based on
    : 'No ratings yet'; // Nothing to show for a new user

// Panel under a ride card: pending requests (each with its own Accept / Decline) and the already confirmed passengers
const BookingRequests = ({ ride, requests, confirmed, busyId, onAccept, onDecline }) => {
  if (requests.length === 0 && confirmed.length === 0) return null; // Nothing to show for this ride

  return (
    <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      {/* ---------- Pending requests: the driver decides on each one separately ---------- */}
      {requests.length > 0 && (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <h4 className="text-sm font-semibold text-gray-900">Booking requests</h4>
            <Badge variant="warning">{requests.length} pending</Badge>
          </div>

          <ul className="space-y-3">
            {requests.map((booking) => {
              const fits = booking.seatsBooked <= ride.availableSeats; // Can this request still fit in the free seats?
              const busy = busyId === booking.id; // True while this request is being sent to the server
              return (
                <li
                  key={booking.id}
                  className="flex flex-col gap-3 rounded-lg border border-gray-100 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Passenger details */}
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                      {initialsOf(booking.passenger)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {booking.passenger.firstName} {booking.passenger.lastName}
                      </p>
                      <p className="text-xs text-gray-500">{ratingLabel(booking.passenger)}</p>
                      <p className="text-xs text-gray-500">
                        {booking.seatsBooked} seat(s) · ₹{ride.pricePerSeat * booking.seatsBooked} · {timeAgo(booking.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* One decision per request: there is deliberately no "accept all" */}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onDecline(booking)}
                    >
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy || !fits}
                      title={fits ? 'Accept this passenger' : 'Not enough free seats'}
                      onClick={() => onAccept(booking)}
                    >
                      Accept
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ---------- Confirmed passengers: so the driver can still see who is coming after accepting ---------- */}
      {confirmed.length > 0 && (
        <div className={requests.length > 0 ? 'mt-4 border-t border-gray-100 pt-3' : ''}>
          <h4 className="mb-2 text-sm font-semibold text-gray-900">Confirmed passengers</h4>
          <ul className="space-y-2">
            {confirmed.map((booking) => (
              <li key={booking.id} className="flex items-center justify-between text-sm text-gray-700">
                <span>{booking.passenger.firstName} {booking.passenger.lastName}</span>
                <Badge variant="success">{booking.seatsBooked} seat(s)</Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default BookingRequests;
