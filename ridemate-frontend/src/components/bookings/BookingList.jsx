import React, { useState, useEffect, useCallback } from 'react'; // Core React hooks
import { Link } from 'react-router-dom'; // Navigation
import { CalendarX2, CircleAlert } from 'lucide-react'; // Empty-state and error icons
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { bookingService } from '../../services/bookingService'; // Booking API calls
import { Button } from '../ui/button'; // Shared button
import BookingCard from './BookingCard'; // One booking

// Live bookings (waiting or confirmed) are listed before finished ones
const isLive = (booking) => booking.status === 'PENDING' || booking.status === 'CONFIRMED';

// Live bookings first (soonest trip first), then the rest (most recent trip first)
const sortBookings = (list) =>
  [...list].sort((a, b) => {
    if (isLive(a) !== isLive(b)) return isLive(a) ? -1 : 1; // Live before finished
    const diff = new Date(a.ride.departureTime) - new Date(b.ride.departureTime); // Earlier trip is negative
    return isLive(a) ? diff : -diff; // Soonest first for live, newest first for finished
  });

const BookingList = () => {
  const toast = useToast(); // Pop-up messages
  const [passengerBookings, setPassengerBookings] = useState([]); // Seats I requested
  const [driverBookings, setDriverBookings] = useState([]); // Requests made on my rides
  const [activeTab, setActiveTab] = useState('passenger'); // Which list is shown
  const [loading, setLoading] = useState(true); // True until the first load finishes
  const [loadError, setLoadError] = useState(false); // True when loading failed
  const [busyId, setBusyId] = useState(null); // Booking currently being changed

  // Loads both lists in parallel
  const loadBookings = useCallback(async () => {
    try {
      const [passenger, driver] = await Promise.all([
        bookingService.getPassengerBookings(), // GET /bookings/passenger
        bookingService.getDriverBookings(), // GET /bookings/driver
      ]);
      setPassengerBookings(Array.isArray(passenger) ? passenger : []); // Always keep arrays
      setDriverBookings(Array.isArray(driver) ? driver : []);
      setLoadError(false); // Clear an earlier error after a successful retry
    } catch (error) {
      console.error('Failed to load bookings:', error); // Keep a trace for debugging
      setLoadError(true); // Show the retry banner
    } finally {
      setLoading(false); // Hide the loading skeleton
    }
  }, []);

  // First load
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Runs one booking action with shared busy / reload / toast handling
  const runAction = async (bookingId, action, successMessage, failureMessage, kind = 'success') => {
    setBusyId(bookingId); // Disable this card's buttons while the call runs
    try {
      await action(bookingId); // Call the API
      toast[kind](successMessage); // Tell the user it worked
    } catch (error) {
      toast.error(error.response?.data?.message || failureMessage); // Show the server's reason
    } finally {
      await loadBookings(); // Reload either way so the lists match the server
      setBusyId(null); // Re-enable the buttons
    }
  };

  // Driver accepts a pending request
  const handleConfirm = (bookingId) =>
    runAction(bookingId, bookingService.confirmBooking, 'Booking confirmed successfully!', 'Failed to confirm booking');

  // Driver declines a pending request
  const handleDecline = (bookingId) => {
    if (!window.confirm('Decline this booking request?')) return; // Stop if the driver changes their mind
    runAction(bookingId, bookingService.declineBooking, 'Booking request declined', 'Failed to decline booking', 'info');
  };

  // Passenger or driver cancels a live booking
  const handleCancel = (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return; // Stop if they change their mind
    runAction(bookingId, bookingService.cancelBooking, 'Booking cancelled successfully!', 'Failed to cancel booking');
  };

  const tabs = [
    { key: 'passenger', label: 'As passenger', count: passengerBookings.length },
    { key: 'driver', label: 'As driver', count: driverBookings.length },
  ];
  const current = sortBookings(activeTab === 'passenger' ? passengerBookings : driverBookings); // Bookings of the active tab

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="mb-1.5 text-[32px] font-bold leading-tight tracking-tight text-slate-900">Bookings</h1>
        <p className="text-base text-slate-600">Track the seats you have requested and the requests you have received.</p>
      </div>

      {/* Role pills */}
      <div role="tablist" aria-label="Booking role" className="mb-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key} // Announces the active tab
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex h-11 items-center rounded-full px-[18px] text-[15px] transition-colors ${
              activeTab === tab.key
                ? 'bg-indigo-600 font-semibold text-white' // Active pill
                : 'border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50' // Inactive pill
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Load failure with a retry */}
      {loadError && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <span className="flex items-center gap-2">
            <CircleAlert className="h-5 w-5" aria-hidden="true" />
            We could not load your bookings.
          </span>
          <Button variant="outline" size="sm" onClick={loadBookings}>Try again</Button>
        </div>
      )}

      {loading ? (
        // Two placeholder cards while the first load runs
        <div role="status" aria-label="Loading your bookings" className="flex flex-wrap gap-5">
          {[0, 1].map((i) => <div key={i} className="h-72 flex-[1_1_440px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
        </div>
      ) : current.length > 0 ? (
        // Booking cards, two per row on wide screens
        <section aria-label="Your bookings" className="flex flex-wrap gap-5">
          {current.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              isDriver={activeTab === 'driver'}
              busy={busyId === booking.id}
              onConfirm={handleConfirm}
              onDecline={handleDecline}
              onCancel={handleCancel}
            />
          ))}
        </section>
      ) : (
        // Friendly empty state
        !loadError && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <CalendarX2 className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mb-1 text-lg font-semibold text-slate-900">
              {activeTab === 'passenger' ? 'No bookings yet' : 'No requests yet'}
            </h2>
            <p className="mb-5 max-w-sm text-[15px] text-slate-600">
              {activeTab === 'passenger'
                ? 'Find a ride and request a seat. It will show up here.'
                : 'When passengers request seats on your rides, they will appear here and on My rides.'}
            </p>
            <Button asChild>
              <Link to={activeTab === 'passenger' ? '/search' : '/my-rides'}>
                {activeTab === 'passenger' ? 'Find a ride' : 'Go to My rides'}
              </Link>
            </Button>
          </div>
        )
      )}
    </div>
  );
};

export default BookingList; // Used by the /bookings route
