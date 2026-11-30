import React from 'react'; // React is needed to write JSX
import { Link } from 'react-router-dom'; // Client-side navigation
import { Button } from '../ui/button'; // Shared button
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Avatar } from '../ui/avatar'; // Initials circle
import { Rating } from '../ui/rating'; // Star + score, or a label
import { RouteTimeline } from '../ui/route-timeline'; // Times, dots and places
import { formatDay, fullName, seatsLabel } from '../../lib/format'; // Display helpers
import { driverEmptyLabel } from '../../lib/driver'; // "New driver" rule
import PassengerSummary from '../passengers/PassengerSummary'; // Name · age · gender lines

// Status chip text and colour for every booking status
const STATUS = {
  PENDING: { label: 'Pending', variant: 'warning' },
  CONFIRMED: { label: 'Confirmed', variant: 'success' },
  DECLINED: { label: 'Declined', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', variant: 'secondary' },
  COMPLETED: { label: 'Completed', variant: 'default' },
};

// One-line explanation under each card, depending on who is looking and the status
const NOTES = {
  passenger: {
    PENDING: 'Waiting for the driver to reply. We will notify you.',
    CONFIRMED: 'The driver confirmed your seats.',
    DECLINED: 'The driver could not take this request. You can look for another ride.',
    CANCELLED: 'This booking was cancelled.',
    COMPLETED: 'This ride is complete.',
  },
  driver: {
    PENDING: 'Review this request and reply. Accepting reserves the seats.',
    CONFIRMED: 'You accepted this passenger.',
    DECLINED: 'You declined this request.',
    CANCELLED: 'This booking was cancelled.',
    COMPLETED: 'This ride is complete.',
  },
};

// A booking as seen by the passenger (isDriver = false) or by the driver (isDriver = true)
const BookingCard = ({ booking, isDriver, busy, onConfirm, onDecline, onCancel }) => {
  const { ride, status } = booking; // Shortcuts to the ride and the booking status
  const statusInfo = STATUS[status] || { label: status, variant: 'secondary' }; // Fall back to the raw text for unknown statuses
  const other = isDriver ? booking.passenger : ride.driver; // The person on the other side of this booking
  const total = ride.pricePerSeat * booking.seatsBooked; // Total price of this booking
  const note = NOTES[isDriver ? 'driver' : 'passenger'][status]; // Explanation line
  const canCancel = status === 'PENDING' || status === 'CONFIRMED'; // Only live bookings can be cancelled
  const cancelLabel = status === 'PENDING' && !isDriver ? 'Cancel request' : 'Cancel booking'; // Wording from the design

  // Chat link that opens the conversation with the other person straight away
  const chatState = {
    chatWith: { id: other.id, firstName: other.firstName, lastName: other.lastName, profilePicture: other.profilePicture },
  };

  return (
    <article className="flex min-w-0 flex-[1_1_440px] flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Top row: status chip and travel date */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Badge variant={statusInfo.variant} className="px-3 py-1.5">{statusInfo.label}</Badge>
        <span className="text-sm text-slate-600">{formatDay(ride.departureTime)}</span>
      </div>

      {/* Route */}
      <RouteTimeline
        departAt={ride.departureTime}
        arriveAt={ride.arrivalTime}
        durationMinutes={ride.duration}
        origin={ride.origin}
        destination={ride.destination}
      />

      {/* The other person, and what this booking costs */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-slate-200 pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          <Avatar person={other} size="sm" />
          <span className="text-[15px] font-semibold text-slate-900">{fullName(other)}</span>
          <Rating
            average={other.averageRating}
            count={other.totalRatings}
            emptyLabel={isDriver ? 'No ratings yet' : driverEmptyLabel(other)}
          />
        </div>
        <span className="text-[15px] font-semibold text-slate-900">
          {seatsLabel(booking.seatsBooked)} · ₹{total}
        </span>
      </div>

      {/* Who is travelling on this booking (old bookings have no list, so this renders nothing) */}
      {booking.passengers && booking.passengers.length > 0 && (
        <div className="-mt-1">
          <h3 className="mb-1 text-[13px] font-semibold text-slate-500">Travelling</h3>
          <PassengerSummary passengers={booking.passengers} />
        </div>
      )}

      {/* Explanation, plus the passenger's phone number for the driver */}
      <p className="text-sm leading-relaxed text-slate-600">{note}</p>
      {isDriver && booking.passenger.phoneNumber && (
        <p className="-mt-3 text-sm text-slate-600">Phone: {booking.passenger.phoneNumber}</p>
      )}

      {/* Actions that make sense for this role and status */}
      <div className="flex flex-wrap gap-2">
        {/* Driver answers a pending request right here as well */}
        {isDriver && status === 'PENDING' && (
          <>
            <Button disabled={busy} onClick={() => onConfirm(booking.id)}>Accept</Button>
            <Button variant="outline" disabled={busy} onClick={() => onDecline(booking.id)}>Decline</Button>
          </>
        )}

        {/* Passenger whose request was declined is pointed back to search */}
        {!isDriver && status === 'DECLINED' && (
          <Button asChild>
            <Link to="/search">Find another ride</Link>
          </Button>
        )}

        {/* Chat with the other person once the booking is confirmed */}
        {status === 'CONFIRMED' && (
          <Button asChild>
            <Link to="/messages" state={chatState}>{isDriver ? 'Message passenger' : 'Message driver'}</Link>
          </Button>
        )}

        {/* Every booking links back to its ride, except the declined passenger card (which has the search button) */}
        {!(status === 'DECLINED' && !isDriver) && (
          <Button asChild variant="outline">
            <Link to={`/rides/${ride.id}`}>View ride</Link>
          </Button>
        )}

        {/* Cancel while the booking is still live */}
        {canCancel && (
          <Button variant="dangerGhost" disabled={busy} onClick={() => onCancel(booking.id)}>
            {cancelLabel}
          </Button>
        )}
      </div>
    </article>
  );
};

export default BookingCard; // Used by BookingList
