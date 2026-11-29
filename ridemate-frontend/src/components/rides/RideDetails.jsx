import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { rideService } from '../../services/rideService';
import { bookingService } from '../../services/bookingService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

// Ride detail screen. Scope note: payment, live tracking, map view and emergency SOS
// were removed on 26 Jul 2026 — they are preserved on the `feature/deferred-scope` branch.
const RideDetails = () => {
  const { id } = useParams();               // ride id from the /rides/:id route
  const { user } = useAuth();               // currently logged-in user, for the "is this mine?" check
  const navigate = useNavigate();
  const toast = useToast();

  const [ride, setRide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seatsToBook, setSeatsToBook] = useState(1);
  const [booking, setBooking] = useState(false);   // true only while the request is in flight

  useEffect(() => {
    loadRide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadRide = async () => {
    try {
      const data = await rideService.getRideById(id);
      setRide(data);
    } catch (error) {
      console.error('Failed to load ride:', error);
      toast.error('Failed to load ride details');
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async () => {
    // Guard against a seat count the ride cannot satisfy before hitting the API.
    if (!ride || seatsToBook < 1 || seatsToBook > ride.availableSeats) {
      toast.error('Invalid number of seats');
      return;
    }

    setBooking(true);
    try {
      await bookingService.createBooking({
        rideId: ride.id,
        seatsBooked: seatsToBook
      });

      // The booking is created as PENDING — the driver still has to approve it,
      // so the wording here must not imply the seat is already secured.
      toast.success('Request sent. The driver will confirm your booking shortly.');
      navigate('/bookings');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create booking');
    } finally {
      setBooking(false);
    }
  };

  const formatDate = (dateString) => new Date(dateString).toLocaleString();

  if (loading) return <div className="loading">Loading...</div>;
  if (!ride) return <div className="error">Ride not found</div>;

  const isOwnRide = user?.id === ride.driver.id;
  const totalPrice = seatsToBook * ride.pricePerSeat;

  return (
    <div className="ride-details-container">
      <div className="ride-details-card">
        <div className="ride-header">
          <h2>Ride Details</h2>
          <div className="header-badges">
            <span className={`status ${ride.isActive ? 'active' : 'inactive'}`}>
              {ride.isActive ? 'Active' : 'Inactive'}
            </span>
            {ride.womenOnly && <span className="badge">Women Only</span>}
            {ride.petFriendly && <span className="badge">Pet Friendly</span>}
          </div>
        </div>

        <div className="ride-route-large">
          <div className="location-large">
            <h3>From</h3>
            <p>{ride.origin}</p>
          </div>
          <div className="arrow-large">&rarr;</div>
          <div className="location-large">
            <h3>To</h3>
            <p>{ride.destination}</p>
          </div>
        </div>

        <div className="ride-info-grid">
          <div className="info-item">
            <strong>Departure Time</strong>
            <p>{formatDate(ride.departureTime)}</p>
          </div>

          <div className="info-item">
            <strong>Vehicle Type</strong>
            <p>{ride.vehicleType}</p>
          </div>

          <div className="info-item">
            <strong>Available Seats</strong>
            <p>{ride.availableSeats} / {ride.totalSeats}</p>
          </div>

          <div className="info-item">
            <strong>Price per Seat</strong>
            <p>&#8377;{ride.pricePerSeat}</p>
          </div>

          {ride.vehicleModel && (
            <div className="info-item">
              <strong>Vehicle Model</strong>
              <p>{ride.vehicleModel}</p>
            </div>
          )}

          {ride.vehicleNumber && (
            <div className="info-item">
              <strong>Vehicle Number</strong>
              <p>{ride.vehicleNumber}</p>
            </div>
          )}

          {/* Field is `distance` on the Ride entity, not `estimatedDuration` as previously coded. */}
          {ride.distance && (
            <div className="info-item">
              <strong>Distance</strong>
              <p>{ride.distance} km</p>
            </div>
          )}

          {ride.duration && (
            <div className="info-item">
              <strong>Estimated Duration</strong>
              <p>{ride.duration} min</p>
            </div>
          )}
        </div>

        {ride.additionalInfo && (
          <div className="additional-info">
            <strong>Additional Information</strong>
            <p>{ride.additionalInfo}</p>
          </div>
        )}

        <div className="driver-section">
          <h3>Driver Information</h3>
          <div className="driver-details">
            <img
              src={ride.driver.profilePicture || '/default-avatar.png'}
              alt={ride.driver.firstName}
              className="driver-avatar-large"
            />
            <div>
              <h4>
                {ride.driver.firstName} {ride.driver.lastName}
                {/* User entity exposes `isIdVerified`, not `verified`. */}
                {ride.driver.isIdVerified && <span className="verified-badge">&#10003;</span>}
              </h4>
              <p>{ride.driver.averageRating?.toFixed(1) || 'N/A'} &#9733; ({ride.driver.totalRatings} ratings)</p>
              <p>{ride.driver.email}</p>
              <p>{ride.driver.phoneNumber}</p>
              {ride.driver.totalRidesOffered > 0 && (
                <p>{ride.driver.totalRidesOffered} rides offered</p>
              )}
            </div>
          </div>
        </div>

        {!isOwnRide && ride.isActive && ride.availableSeats > 0 && (
          <div className="booking-section">
            <h3>Request This Ride</h3>
            <div className="booking-form">
              <label>Number of Seats</label>
              <input
                type="number"
                value={seatsToBook}
                // Clamp the value on every keystroke so the state can never exceed availability.
                onChange={(e) =>
                  setSeatsToBook(
                    Math.max(1, Math.min(ride.availableSeats, parseInt(e.target.value, 10) || 1))
                  )
                }
                min="1"
                max={ride.availableSeats}
              />
              <div className="price-breakdown">
                <div className="price-row">
                  <span>Price per seat:</span>
                  <span>&#8377;{ride.pricePerSeat}</span>
                </div>
                <div className="price-row">
                  <span>Number of seats:</span>
                  <span>&times; {seatsToBook}</span>
                </div>
                <div className="price-row total">
                  <strong>Total:</strong>
                  <strong>&#8377;{totalPrice}</strong>
                </div>
              </div>
              <button onClick={handleBooking} className="btn btn-primary" disabled={booking}>
                {booking ? 'Sending request...' : 'Request Booking'}
              </button>
            </div>
          </div>
        )}

        {isOwnRide && (
          <div className="own-ride-actions">
            <p>This is your ride. You can manage it from the "My Rides" page.</p>
            <button className="btn btn-secondary" onClick={() => navigate('/my-rides')}>
              Go to My Rides
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RideDetails;
