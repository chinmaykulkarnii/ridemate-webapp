import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom'; // Reads ?ride=<id> when we arrive from a notification
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { rideService } from '../../services/rideService';
import { bookingService } from '../../services/bookingService'; // Accept / decline calls
import RideCard from './RideCard';
import BookingRequests from './BookingRequests'; // Pending requests + confirmed passengers panel

const RideList = () => {
  const { user } = useAuth();
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); // Message shown when cancel/edit fails
  const [editingId, setEditingId] = useState(null); // Id of the ride whose seats are being edited
  const [seatsInput, setSeatsInput] = useState(1); // Value typed in the seats box
  const [driverBookings, setDriverBookings] = useState([]); // Every booking made on this driver's rides
  const [busyId, setBusyId] = useState(null); // Id of the request currently being accepted / declined
  const toast = useToast(); // Pop-up messages
  const [searchParams] = useSearchParams(); // Query string of the current URL
  const focusRideId = Number(searchParams.get('ride')) || null; // Ride to highlight when opened from a notification

  useEffect(() => {
    loadRides();
    loadBookings(); // Also fetch the booking requests for these rides
  }, [user]);

  // When we arrive from a notification, scroll the matching ride into view once the list has rendered
  useEffect(() => {
    if (!loading && focusRideId) {
      document.getElementById(`ride-${focusRideId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, focusRideId]);

  const loadRides = async () => {
    try {
      const data = await rideService.getMyRides(user.id);
      // Ensure data is always an array
      if (Array.isArray(data)) {
        setRides(data);
      } else if (data && Array.isArray(data.rides)) {
        setRides(data.rides);
      } else {
        setRides([]);
      }
    } catch (error) {
      console.error('Failed to load rides:', error);
      setRides([]);
    } finally {
      setLoading(false);
    }
  };

  // Loads all bookings made on the logged-in driver's rides
  const loadBookings = async () => {
    try {
      const data = await bookingService.getDriverBookings(); // GET /bookings/driver
      setDriverBookings(Array.isArray(data) ? data : []); // Always keep an array
    } catch (error) {
      console.error('Failed to load booking requests:', error);
      setDriverBookings([]); // Show no requests rather than crash
    }
  };

  // Reloads rides and requests together so both always agree
  const refreshAll = () => Promise.all([loadRides(), loadBookings()]);

  // Bookings of one ride with a given status, oldest first so requests are handled in the order they arrived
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
      await refreshAll(); // Reload either way, so lists show what the server now says (e.g. requests auto-declined when seats ran out)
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

  // Seats already confirmed = total seats minus the ones still free
  const confirmedSeatsOf = (ride) => ride.totalSeats - ride.availableSeats;

  // A ride can be changed only while it is active and has not departed yet
  const isChangeable = (ride) =>
    ride.isActive !== false && new Date(ride.departureTime) > new Date();

  const handleCancel = async (ride) => {
    const confirmed = confirmedSeatsOf(ride); // How many seats passengers already hold
    const message = confirmed > 0
      ? `${confirmed} seat(s) are already confirmed. Passengers will be notified and this will be counted on your profile. Cancel this ride?`
      : 'Cancel this ride?'; // Simple prompt when nobody has booked
    if (!window.confirm(message)) return; // Stop if the driver changes their mind

    setError(''); // Clear any old error
    try {
      await rideService.cancelRide(ride.id); // Ask the server to cancel
      await refreshAll(); // Refresh rides and requests
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel ride'); // Show server's reason
    }
  };

  const startEditSeats = (ride) => {
    setEditingId(ride.id); // Open the seats editor for this ride
    setSeatsInput(ride.totalSeats); // Start from the current total
    setError(''); // Clear any old error
  };

  const saveSeats = async (ride) => {
    setError(''); // Clear any old error
    try {
      await rideService.updateSeats(ride.id, seatsInput); // Send the new total to the server
      setEditingId(null); // Close the editor
      await refreshAll(); // Refresh rides and requests
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update seats'); // Show server's reason
    }
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="ride-list-container">
      <h2>My Posted Rides</h2>
      {error && <div className="error-message">{error}</div>}
      {rides.length > 0 ? (
        <div className="rides-grid">
          {rides.map(ride => (
            <div
              key={ride.id}
              id={`ride-${ride.id}`} // Lets the notification link scroll straight to this ride
              className={`my-ride-item ${focusRideId === ride.id ? 'rounded-xl ring-2 ring-indigo-500 ring-offset-4' : ''}`} // Highlight the ride the notification pointed to
            >
              <RideCard ride={ride} />

              {ride.isActive === false && <p><strong>Cancelled</strong></p>}

              {/* Requests only matter while the ride can still change; confirmed passengers stay visible on live rides */}
              {ride.isActive !== false && (
                <BookingRequests
                  ride={ride}
                  requests={isChangeable(ride) ? bookingsOf(ride, 'PENDING') : []}
                  confirmed={bookingsOf(ride, 'CONFIRMED')}
                  busyId={busyId}
                  onAccept={handleAccept}
                  onDecline={handleDecline}
                />
              )}

              {isChangeable(ride) && (
                editingId === ride.id ? (
                  <div className="seats-editor">
                    <label>Total seats</label>
                    <input
                      type="number"
                      min={Math.max(1, confirmedSeatsOf(ride))}
                      max={ride.vehicleType === 'BIKE' ? 1 : 8} // Same cap as the backend
                      value={seatsInput}
                      onChange={(e) => setSeatsInput(e.target.value)}
                    />
                    <small>Minimum {Math.max(1, confirmedSeatsOf(ride))} (already confirmed)</small>
                    <button className="btn btn-primary" onClick={() => saveSeats(ride)}>Save</button>
                    <button className="btn btn-secondary" onClick={() => setEditingId(null)}>Close</button>
                  </div>
                ) : (
                  <div className="ride-actions">
                    <button className="btn btn-secondary" onClick={() => startEditSeats(ride)}>Edit Seats</button>
                    <button className="btn btn-danger" onClick={() => handleCancel(ride)}>Cancel Ride</button>
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <p>You haven't posted any rides yet.</p>
          <a href="/rides/create" className="btn btn-primary">Post a Ride</a>
        </div>
      )}
    </div>
  );
};

export default RideList;