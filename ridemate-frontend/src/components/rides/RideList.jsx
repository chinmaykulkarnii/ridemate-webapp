import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { rideService } from '../../services/rideService';
import RideCard from './RideCard';

const RideList = () => {
  const { user } = useAuth();
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); // Message shown when cancel/edit fails
  const [editingId, setEditingId] = useState(null); // Id of the ride whose seats are being edited
  const [seatsInput, setSeatsInput] = useState(1); // Value typed in the seats box

  useEffect(() => {
    loadRides();
  }, [user]);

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
      await loadRides(); // Refresh the list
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
      await loadRides(); // Refresh the list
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
            <div key={ride.id} className="my-ride-item">
              <RideCard ride={ride} />

              {ride.isActive === false && <p><strong>Cancelled</strong></p>}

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