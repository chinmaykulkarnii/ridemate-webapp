import React from 'react'; // React is needed to write JSX
import { Link } from 'react-router-dom'; // Client-side navigation to the ride page
import { Button } from '../ui/button'; // Shared button
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Avatar } from '../ui/avatar'; // Initials circle
import { Rating } from '../ui/rating'; // Star + score, or a "new driver" label
import { RouteTimeline } from '../ui/route-timeline'; // Times, dots and places
import { fullName, seatsLabel } from '../../lib/format'; // Display helpers
import { driverEmptyLabel } from '../../lib/driver'; // "New driver" rule

// "CAR" -> "Car", "BIKE" -> "Bike"
const vehicleLabel = (type) => (type ? type.charAt(0) + type.slice(1).toLowerCase() : '');

// One ride in the search results
const RideCard = ({ ride, seats }) => { // seats = how many seats the passenger searched for
  const seatsLeft = ride.availableSeats; // Free seats right now
  const vehicle = [vehicleLabel(ride.vehicleType), [ride.vehicleColor, ride.vehicleModel].filter(Boolean).join(' ')].filter(Boolean).join(' · '); // "Car · White Swift Dzire"

  return (
    <article className="flex flex-wrap items-stretch gap-x-8 gap-y-5 rounded-2xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md sm:p-6">
      {/* Left: when and where */}
      <div className="min-w-0 flex-[1_1_280px]">
        <RouteTimeline
          departAt={ride.departureTime}
          arriveAt={ride.arrivalTime}
          durationMinutes={ride.duration}
          origin={ride.origin}
          destination={ride.destination}
        />
      </div>

      {/* Right: price and the main action */}
      <div className="flex flex-none flex-col items-end justify-between gap-3">
        <div className="text-right">
          <div className="text-[26px] font-bold leading-tight tracking-tight text-slate-900">₹{ride.pricePerSeat}</div>
          <div className="text-[13px] text-slate-500">per seat</div>
        </div>
        {/* Details page opens with the same seat count; Button asChild needs exactly ONE child, so no stray text beside the Link */}
        <Button asChild>
          <Link to={seats ? `/rides/${ride.id}?seats=${seats}` : `/rides/${ride.id}`}>View ride</Link>
        </Button>
      </div>

      {/* Bottom strip: who drives and what to expect */}
      <div className="flex basis-full flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-slate-200 pt-4">
        <Avatar person={ride.driver} size="sm" />
        <span className="text-[15px] font-semibold text-slate-900">{fullName(ride.driver)}</span>
        <Rating average={ride.driver.averageRating} count={ride.driver.totalRatings} emptyLabel={driverEmptyLabel(ride.driver)} />
        <Badge variant="secondary">{vehicle}</Badge>
        <span className="text-sm text-slate-600">{seatsLabel(seatsLeft)} left</span>
        {ride.pickupDistanceKm != null && <span className="text-sm text-slate-600">{ride.pickupDistanceKm} km from your pickup</span>} {/* Only present for distance searches */}
        {seatsLeft === 1 && <Badge variant="warning">Last seat</Badge>}
        {ride.womenOnly && <Badge>Women only</Badge>}
        {ride.noSmoking && <Badge>No smoking</Badge>} {/* Driver does not allow smoking */}
        {ride.maxTwoInBack && <Badge>Max 2 in back</Badge>} {/* Comfortable back seat */}
        {ride.acOn === true && <Badge>AC</Badge>} {/* Only shown when the driver said AC is on */}
      </div>
    </article>
  );
};

export default RideCard; // Used by SearchRides
