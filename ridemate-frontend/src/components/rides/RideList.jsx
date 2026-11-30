import React, { useState, useEffect, useCallback, useRef } from 'react'; // Core React hooks
import { Link, useSearchParams } from 'react-router-dom'; // Link for navigation, useSearchParams reads ?ride=<id>
import { Car } from 'lucide-react'; // Icon for the empty state
import { useAuth } from '../../context/AuthContext'; // Logged-in driver
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { rideService } from '../../services/rideService'; // Ride API calls
import { bookingService } from '../../services/bookingService'; // Accept / decline calls
import { Button } from '../ui/button'; // Shared button
import MyRideCard from './MyRideCard'; // One ride with its requests and passengers

// The three tabs, in display order
const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];

// Which tab a ride belongs to: cancelled first, then by whether it has departed
const tabOf = (ride) => {
  if (ride.isActive === false) return 'cancelled'; // Driver cancelled it
  return new Date(ride.departureTime) > new Date() ? 'upcoming' : 'past'; // Still ahead, or already left
};

// Text shown when a tab has no rides
const EMPTY_TEXT = {
  upcoming: { title: 'No upcoming rides', body: 'Post a ride and passengers can start requesting seats.' },
  past: { title: 'No past rides yet', body: 'Rides you have completed will appear here.' },
  cancelled: { title: 'No cancelled rides', body: 'Rides you cancel will be listed here.' },
};

const RideList = () => {
  const { user } = useAuth(); // Logged-in driver
  const toast = useToast(); // Pop-up messages
  const [searchParams] = useSearchParams(); // Query string of the current URL
  const focusRideId = Number(searchParams.get('ride')) || null; // Ride to highlight when opened from a notification

  const [rides, setRides] = useState([]); // The driver's rides
  const [driverBookings, setDriverBookings] = useState([]); // Every booking made on this driver's rides
  const [loading, setLoading] = useState(true); // True until the first load finishes
  const [filter, setFilter] = useState('upcoming'); // Active tab
  const [busyId, setBusyId] = useState(null); // Id of the request currently being accepted / declined
  const [error, setError] = useState(null); // { rideId, message } for a failed cancel / seat edit
  const handledFocus = useRef(false); // Makes the "jump to the notified ride" step run only once

  // Loads the driver's rides; useCallback keeps the function identity stable for effects
  const loadRides = useCallback(async () => {
    try {
      const data = await rideService.getMyRides(user.id); // GET /rides/driver/{id}
      if (Array.isArray(data)) setRides(data); // Normal response
      else if (data && Array.isArray(data.rides)) setRides(data.rides); // Wrapped response
      else setRides([]); // Anything else: show an empty list
    } catch (err) {
      console.error('Failed to load rides:', err); // Keep a trace for debugging
      setRides([]); // Show an empty list rather than crash
    }
  }, [user]);

  // Loads all bookings made on the logged-in driver's rides
  const loadBookings = useCallback(async () => {
    try {
      const data = await bookingService.getDriverBookings(); // GET /bookings/driver
      setDriverBookings(Array.isArray(data) ? data : []); // Always keep an array
    } catch (err) {
      console.error('Failed to load booking requests:', err); // Keep a trace for debugging
      setDriverBookings([]); // Show no requests rather than crash
    }
  }, []);

  // Reloads rides and requests together so both always agree
  const refreshAll = useCallback(() => Promise.all([loadRides(), loadBookings()]), [loadRides, loadBookings]);

  // First load (and again if the logged-in user changes)
  useEffect(() => {
    refreshAll().finally(() => setLoading(false)); // Hide the loading skeleton once both calls finish
  }, [refreshAll]);

  // Arriving from a notification: open the tab holding that ride, then scroll it into view (once)
  useEffect(() => {
    if (loading || !focusRideId || handledFocus.current) return; // Nothing to do, or already done
    const target = rides.find((ride) => ride.id === focusRideId); // The ride the notification pointed to
    if (!target) {
      handledFocus.current = true; // Ride not found; stop trying
      return;
    }
    if (tabOf(target) !== filter) {
      setFilter(tabOf(target)); // Switch tab first; this effect runs again after the re-render
      return;
    }
    handledFocus.current = true; // Mark as handled so later refreshes do not re-scroll
    document.getElementById(`ride-${focusRideId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); // Smooth scroll
  }, [loading, rides, focusRideId, filter]);

  // Bookings of one ride with a given status, oldest first so requests are handled in arrival order
  const bookingsOf = (ride, status) =>
    driverBookings
      .filter((b) => b.ride?.id === ride.id && b.status === status) // Only this ride and this status
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); // Oldest request first

  // Driver accepts ONE request
  const handleAccept = async (booking) => {
    setBusyId(booking.id); // Disable this request's buttons while the call runs
    try {
      await bookingService.confirmBooking(booking.id); // PUT /bookings/{id}/confirm
      toast.success(`${booking.passenger.firstName} is confirmed for this ride`); // Tell the driver it worked
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to accept request'); // Show the server's reason
    } finally {
      await refreshAll(); // Reload either way so lists match the server (e.g. requests auto-declined when seats ran out)
      setBusyId(null); // Re-enable the buttons
    }
  };

  // Driver declines ONE request
  const handleDecline = async (booking) => {
    if (!window.confirm(`Decline ${booking.passenger.firstName}'s request?`)) return; // Stop if the driver changes their mind
    setBusyId(booking.id); // Disable this request's buttons while the call runs
    try {
      await bookingService.declineBooking(booking.id); // PUT /bookings/{id}/decline
      toast.info(`Request from ${booking.passenger.firstName} declined`); // Confirm the action
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to decline request'); // Show the server's reason
    } finally {
      await refreshAll(); // Reload so the declined request disappears
      setBusyId(null); // Re-enable the buttons
    }
  };

  // Driver cancels a whole ride
  const handleCancel = async (ride) => {
    const confirmedSeats = ride.totalSeats - ride.availableSeats; // Seats passengers already hold
    const message =
      confirmedSeats > 0
        ? `${confirmedSeats} seat(s) are already confirmed. Passengers will be notified and this will be counted on your profile. Cancel this ride?`
        : 'Cancel this ride?'; // Simple prompt when nobody has booked
    if (!window.confirm(message)) return; // Stop if the driver changes their mind

    setError(null); // Clear any old error
    try {
      await rideService.cancelRide(ride.id); // PUT /rides/{id}/cancel
      toast.info('Ride cancelled'); // Confirm the action
      await refreshAll(); // Refresh rides and requests
    } catch (err) {
      setError({ rideId: ride.id, message: err.response?.data?.message || 'Failed to cancel ride' }); // Show the server's reason on that card
    }
  };

  // Driver changes the total number of seats; resolves true when the server accepted it
  const handleSaveSeats = async (ride, seats) => {
    setError(null); // Clear any old error
    try {
      await rideService.updateSeats(ride.id, seats); // PUT /rides/{id}/seats
      toast.success('Seats updated'); // Confirm the action
      await refreshAll(); // Refresh rides and requests
      return true; // Tell the card it can close the editor
    } catch (err) {
      setError({ rideId: ride.id, message: err.response?.data?.message || 'Failed to update seats' }); // Show the server's reason on that card
      return false; // Keep the editor open
    }
  };

  // Group rides by tab, soonest first for upcoming and most recent first for the others
  const byTab = {
    upcoming: rides.filter((r) => tabOf(r) === 'upcoming').sort((a, b) => new Date(a.departureTime) - new Date(b.departureTime)),
    past: rides.filter((r) => tabOf(r) === 'past').sort((a, b) => new Date(b.departureTime) - new Date(a.departureTime)),
    cancelled: rides.filter((r) => tabOf(r) === 'cancelled').sort((a, b) => new Date(b.departureTime) - new Date(a.departureTime)),
  };
  const visibleRides = byTab[filter]; // Rides of the active tab

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
      {/* Page header: title, one-line help and the main call to action */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="mb-1.5 text-[32px] font-bold leading-tight tracking-tight text-slate-900">My rides</h1>
          <p className="text-base text-slate-600">Manage the rides you posted and reply to booking requests.</p>
        </div>
        <Button asChild>
          <Link to="/rides/create">Post a ride</Link>
        </Button>
      </div>

      {/* Filter pills: Upcoming / Past / Cancelled */}
      <div role="tablist" aria-label="Ride filter" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={filter === tab.key} // Announces the active tab
            onClick={() => setFilter(tab.key)}
            className={`inline-flex h-11 items-center rounded-full px-[18px] text-[15px] transition-colors ${
              filter === tab.key
                ? 'bg-indigo-600 font-semibold text-white' // Active pill
                : 'border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50' // Inactive pill
            }`}
          >
            {tab.label}
            {tab.key === 'upcoming' && byTab.upcoming.length > 0 && ` (${byTab.upcoming.length})`}
          </button>
        ))}
      </div>

      {loading ? (
        // Placeholder card while the first load runs
        <div role="status" aria-label="Loading your rides" className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : visibleRides.length > 0 ? (
        // The rides of the active tab
        <div className="flex flex-col gap-6">
          {visibleRides.map((ride) => (
            <MyRideCard
              key={ride.id}
              ride={ride}
              state={filter}
              focused={focusRideId === ride.id}
              pending={bookingsOf(ride, 'PENDING')}
              confirmed={bookingsOf(ride, 'CONFIRMED')}
              busyId={busyId}
              error={error?.rideId === ride.id ? error.message : ''}
              onAccept={handleAccept}
              onDecline={handleDecline}
              onCancel={handleCancel}
              onSaveSeats={handleSaveSeats}
            />
          ))}
        </div>
      ) : (
        // Friendly empty state for the active tab
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Car className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mb-1 text-lg font-semibold text-slate-900">{EMPTY_TEXT[filter].title}</h2>
          <p className="mb-5 max-w-sm text-[15px] text-slate-600">{EMPTY_TEXT[filter].body}</p>
          {filter === 'upcoming' && (
            <Button asChild>
              <Link to="/rides/create">Post a ride</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default RideList; // Used by the /my-rides route
