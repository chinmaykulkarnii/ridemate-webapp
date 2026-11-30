import React from 'react'; // React is needed to write JSX
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Avatar } from '../ui/avatar'; // Initials circle
import { Rating } from '../ui/rating'; // Star + score, or a "no ratings" label
import { fullName, seatsLabel } from '../../lib/format'; // Display helpers
import PassengerSummary from '../passengers/PassengerSummary'; // Name · age · gender lines

// Lists the passengers who are already confirmed on a ride, so the driver sees who is coming
const ConfirmedPassengers = ({ confirmed }) => {
  if (confirmed.length === 0) return null; // Nobody confirmed yet, so show nothing

  return (
    <section aria-label="Confirmed passengers">
      <h3 className="mb-3 text-base font-semibold text-slate-900">Confirmed passengers</h3>
      <ul className="flex flex-col gap-2">
        {confirmed.map((booking) => (
          <li
            key={booking.id} // Stable key per passenger
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-slate-200 px-4 py-3"
          >
            {/* Passenger identity */}
            <div className="flex min-w-0 items-center gap-3">
              <Avatar person={booking.passenger} size="sm" />
              <span className="truncate text-[15px] font-semibold text-slate-900">{fullName(booking.passenger)}</span>
              <Rating
                average={booking.passenger.averageRating}
                count={booking.passenger.totalRatings}
                className="text-[13px]"
              />
            </div>
            {/* Green chip showing how many seats this passenger holds */}
            <Badge variant="success">Confirmed · {seatsLabel(booking.seatsBooked)}</Badge>
            {/* Full-width line below: who exactly is travelling on this booking */}
            <PassengerSummary passengers={booking.passengers} className="basis-full pl-11" />
          </li>
        ))}
      </ul>
    </section>
  );
};

export default ConfirmedPassengers; // Used by MyRideCard
