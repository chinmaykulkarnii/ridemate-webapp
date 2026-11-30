import React from 'react'; // React is needed to write JSX
import { Button } from '../ui/button'; // Shared button with ready-made variants
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Avatar } from '../ui/avatar'; // Initials circle
import { Rating } from '../ui/rating'; // Star + score, or a "no ratings" label
import { fullName, seatsLabel, timeAgo } from '../../lib/format'; // Display helpers
import PassengerSummary from '../passengers/PassengerSummary'; // Name · age · gender lines

// Grey panel under a ride listing every PENDING request; the driver answers each one separately
const BookingRequests = ({ ride, requests, busyId, onAccept, onDecline }) => {
  if (requests.length === 0) return null; // Nothing to answer, so show no panel at all

  return (
    <section
      aria-label="Booking requests" // Lets screen readers announce what this region is
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      {/* Panel heading with the number of requests still waiting */}
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="text-base font-semibold text-slate-900">Booking requests</h3>
        <Badge variant="warning">{requests.length} pending</Badge>
      </div>

      {/* One card per request: there is deliberately no "accept all" */}
      {requests.map((booking) => {
        const fits = booking.seatsBooked <= ride.availableSeats; // Can this request still fit in the free seats?
        const busy = busyId === booking.id; // True while this request is being sent to the server
        const name = fullName(booking.passenger); // "Pia Passenger"
        return (
          <div
            key={booking.id} // React needs a stable key per row
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5"
          >
            {/* Who is asking: avatar, name, rating and what they want */}
            <div className="flex min-w-0 items-center gap-3">
              <Avatar person={booking.passenger} size="md" />
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold text-slate-900">{name}</div>
                <Rating
                  average={booking.passenger.averageRating}
                  count={booking.passenger.totalRatings}
                  className="text-[13px]"
                />
                <div className="text-[13px] text-slate-600">
                  {seatsLabel(booking.seatsBooked)} · ₹{ride.pricePerSeat * booking.seatsBooked} · {timeAgo(booking.createdAt)}
                </div>
                {/* Everyone who will sit in the car, so the driver can decide with full information */}
                <PassengerSummary passengers={booking.passengers} className="mt-1" />
                {/* Explain why Accept is disabled instead of leaving the driver guessing */}
                {!fits && (
                  <div className="text-[13px] font-medium text-amber-700">
                    Needs {seatsLabel(booking.seatsBooked)}, only {ride.availableSeats} free
                  </div>
                )}
              </div>
            </div>

            {/* The two decisions for this one request */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={busy} // Locked while the request is in flight
                aria-label={`Decline ${name}`} // Screen readers hear which passenger
                onClick={() => onDecline(booking)}
              >
                Decline
              </Button>
              <Button
                className="px-6"
                disabled={busy || !fits} // Locked while in flight or when seats no longer fit
                aria-label={`Accept ${name}`}
                title={fits ? 'Accept this passenger' : 'Not enough free seats'}
                onClick={() => onAccept(booking)}
              >
                Accept
              </Button>
            </div>
          </div>
        );
      })}

      {/* Rule of the flow, stated once so drivers are never surprised */}
      <p className="text-[13px] leading-relaxed text-slate-600">
        Accepting a request reserves its seats. Requests that no longer fit are declined automatically.
      </p>
    </section>
  );
};

export default BookingRequests; // Used by MyRideCard
