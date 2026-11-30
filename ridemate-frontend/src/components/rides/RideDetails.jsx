import React, { useState, useEffect, useCallback } from 'react'; // Core React hooks
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'; // Route id, ?seats= and navigation
import { ArrowLeft, BadgeCheck } from 'lucide-react'; // Back arrow and "verified" tick
import { rideService } from '../../services/rideService'; // Ride API calls
import { useAuth } from '../../context/AuthContext'; // Logged-in user, for the "is this my ride?" check
import { useToast } from '../../context/ToastContext'; // Error pop-ups
import { Button } from '../ui/button'; // Shared button
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Avatar } from '../ui/avatar'; // Initials circle
import { Rating } from '../ui/rating'; // Star + score
import { RouteTimeline } from '../ui/route-timeline'; // Times, dots and places
import { formatDay, fullName } from '../../lib/format'; // Display helpers
import { completedRidesLabel, driverEmptyLabel } from '../../lib/driver'; // "New driver" rule
import { formatPlate } from '../../lib/vehicles'; // "MH12AB1234" -> "MH 12 AB 1234"
import BookingPanel from './BookingPanel'; // The "Request this ride" box

// "CAR" -> "Car", "BIKE" -> "Bike"
const vehicleLabel = (type) => (type ? type.charAt(0) + type.slice(1).toLowerCase() : '');

// One label + value pair in the facts grid
const Fact = ({ label, children }) => (
  <div>
    <dt className="text-[13px] font-semibold text-slate-500">{label}</dt>
    <dd className="text-[15px] font-medium text-slate-900">{children}</dd>
  </div>
);

// Card shown instead of the booking box when the ride cannot be booked
const Notice = ({ title, body, children }) => (
  <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-xl font-bold tracking-tight text-slate-900">{title}</h2>
    <p className="text-[15px] text-slate-600">{body}</p>
    <div>{children}</div>
  </section>
);

// Ride detail screen. Scope note: payment, live tracking, map view and emergency SOS
// were removed on 26 Jul 2026 and are preserved on the `feature/deferred-scope` branch.
const RideDetails = () => {
  const { id } = useParams(); // Ride id from the /rides/:id route
  const [searchParams] = useSearchParams(); // Query string, e.g. ?seats=2 from the search page
  const initialSeats = Number(searchParams.get('seats')) || 1; // Seats the passenger searched for
  const { user } = useAuth(); // Logged-in user
  const navigate = useNavigate(); // Page changer
  const toast = useToast(); // Pop-up messages

  const [ride, setRide] = useState(null); // The ride being shown
  const [loading, setLoading] = useState(true); // True until the first load finishes

  // Loads the ride; useCallback keeps the function stable for the effect below
  const loadRide = useCallback(async () => {
    try {
      setRide(await rideService.getRideById(id)); // GET /rides/{id}
    } catch (error) {
      console.error('Failed to load ride:', error); // Keep a trace for debugging
      toast.error('Failed to load ride details'); // Tell the user
    } finally {
      setLoading(false); // Hide the loading placeholder
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    loadRide();
  }, [loadRide]);

  const page = 'rm-ui mx-auto w-full max-w-[1200px] px-4 pb-16 pt-6 sm:px-8 sm:pt-8'; // Shared page wrapper classes

  if (loading) {
    // Placeholder while loading
    return (
      <div className={page}>
        <div role="status" aria-label="Loading ride" className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!ride) {
    // The ride does not exist (or failed to load)
    return (
      <div className={page}>
        <Notice title="Ride not found" body="This ride may have been removed, or the link is wrong.">
          <Button asChild>
            <Link to="/search">Find a ride</Link>
          </Button>
        </Notice>
      </div>
    );
  }

  const isOwnRide = user?.id === ride.driver.id; // Drivers cannot book their own ride
  const departed = new Date(ride.departureTime) <= new Date(); // The ride has already left
  const cancelled = ride.isActive === false; // Driver cancelled the ride

  // Decide what to show in the right-hand column
  let sidePanel;
  if (isOwnRide) {
    sidePanel = (
      <Notice title="This is your ride" body="Manage seats and booking requests from My rides.">
        <Button asChild>
          <Link to={`/my-rides?ride=${ride.id}`}>Go to My rides</Link>
        </Button>
      </Notice>
    );
  } else if (cancelled) {
    sidePanel = (
      <Notice title="Ride cancelled" body="The driver cancelled this ride, so it cannot be booked.">
        <Button asChild>
          <Link to="/search">Find another ride</Link>
        </Button>
      </Notice>
    );
  } else if (departed) {
    sidePanel = (
      <Notice title="Ride departed" body="This ride has already left, so it cannot be booked.">
        <Button asChild>
          <Link to="/search">Find another ride</Link>
        </Button>
      </Notice>
    );
  } else if (ride.availableSeats < 1) {
    sidePanel = (
      <Notice title="Ride is full" body="All seats are taken. Another ride on this route may still have space.">
        <Button asChild>
          <Link to="/search">Find another ride</Link>
        </Button>
      </Notice>
    );
  } else {
    sidePanel = <BookingPanel ride={ride} initialSeats={initialSeats} />; // key not needed: the ride never changes on this page
  }

  return (
    <div className={page}>
      {/* Back to wherever the passenger came from (usually the search results) */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-indigo-600 transition-colors hover:text-indigo-700"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        Back
      </button>

      <div className="flex flex-wrap items-start gap-6">
        {/* Left column: the ride and the driver */}
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
          <article className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            {/* Title, date and status chips */}
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div>
                <h1 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900">
                  {ride.origin} to {ride.destination}
                </h1>
                <p className="mt-1 text-[15px] text-slate-600">{formatDay(ride.departureTime)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {cancelled ? (
                  <Badge variant="destructive">Cancelled</Badge>
                ) : departed ? (
                  <Badge variant="secondary">Departed</Badge>
                ) : (
                  <Badge variant="success">Open for booking</Badge>
                )}
                {ride.womenOnly && <Badge>Women only</Badge>}
                {ride.noSmoking && <Badge>No smoking</Badge>}
                {ride.maxTwoInBack && <Badge>Max 2 in the back</Badge>}
              </div>
            </div>

            {/* Route with times */}
            <RouteTimeline
              departAt={ride.departureTime}
              arriveAt={ride.arrivalTime}
              durationMinutes={ride.duration}
              origin={ride.origin}
              destination={ride.destination}
            />

            {/* Vehicle and seat facts */}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
              <Fact label="Vehicle">{[vehicleLabel(ride.vehicleType), ride.vehicleModel].filter(Boolean).join(' · ')}</Fact>
              {ride.vehicleColor && <Fact label="Colour">{ride.vehicleColor}</Fact>}
              {ride.vehicleNumber && <Fact label="Vehicle number">{formatPlate(ride.vehicleNumber)}</Fact>}
              {ride.acOn !== null && ride.acOn !== undefined && <Fact label="Air conditioning">{ride.acOn ? 'On' : 'Off'}</Fact>}
              <Fact label="Seats left">{ride.availableSeats} of {ride.totalSeats}</Fact>
              <Fact label="Price per seat">₹{ride.pricePerSeat}</Fact>
              {ride.distance && <Fact label="Distance">{ride.distance} km</Fact>}
            </dl>

            {/* Driver's own notes */}
            {ride.additionalInfo && (
              <div className="border-t border-slate-200 pt-5">
                <h2 className="mb-1 text-base font-semibold text-slate-900">Notes from the driver</h2>
                <p className="text-[15px] leading-relaxed text-slate-600">{ride.additionalInfo}</p>
              </div>
            )}
          </article>

          {/* Driver card. Contact details stay private: passengers can message the driver once a booking is accepted. */}
          <section aria-label="Driver" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Your driver</h2>
            <div className="flex items-center gap-4">
              <Avatar person={ride.driver} size="lg" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-lg font-semibold text-slate-900">
                  <span className="truncate">{fullName(ride.driver)}</span>
                  {ride.driver.isIdVerified && (
                    <BadgeCheck className="h-5 w-5 shrink-0 text-indigo-600" aria-label="ID verified" />
                  )}
                </div>
                <Rating average={ride.driver.averageRating} count={ride.driver.totalRatings} emptyLabel={driverEmptyLabel(ride.driver)} />
                {ride.driver.completedRides > 0 && (
                  <p className="text-sm text-slate-600">{completedRidesLabel(ride.driver.completedRides)}</p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right column: booking box (stays in view while scrolling on wide screens) */}
        <aside className="w-full flex-[0_1_420px] lg:sticky lg:top-24">{sidePanel}</aside>
      </div>
    </div>
  );
};

export default RideDetails; // Used by the /rides/:id route
