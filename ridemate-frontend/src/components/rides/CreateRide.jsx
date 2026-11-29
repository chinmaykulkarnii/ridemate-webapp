import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { rideService } from '../../services/rideService';

const CreateRide = () => {
  const [formData, setFormData] = useState({
    origin: '',
    destination: '',
    departureTime: '',
    arrivalTime: '', // Expected end time of the trip
    vehicleType: 'CAR',
    totalSeats: 1,
    pricePerSeat: '',
    vehicleModel: '',
    vehicleNumber: '',
    additionalInfo: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Seat cap per vehicle type (must match the backend VehicleType enum)
  const maxSeatsFor = (vehicleType) => (vehicleType === 'BIKE' ? 1 : 8);

  const handleChange = (e) => {
    const { name, value } = e.target; // Which field changed and its new value
    const updated = { ...formData, [name]: value }; // Copy the form with the change applied
    if (name === 'vehicleType') { // Vehicle switched: keep seats within its limit
      updated.totalSeats = Math.min(Number(updated.totalSeats) || 1, maxSeatsFor(value)); // Bike -> 1, car -> up to 8
    }
    setFormData(updated); // Save the new form state
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // End must be after start (datetime-local strings compare correctly as text)
    if (formData.arrivalTime <= formData.departureTime) {
      setError('Arrival time must be after departure time'); // Show the problem to the driver
      setLoading(false); // Re-enable the submit button
      return; // Stop here; do not call the API
    }

    try {
      await rideService.createRide(formData);
      navigate('/my-rides');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create ride');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-ride-container">
      <h2>Post a New Ride</h2>
      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit} className="ride-form">
        <div className="form-row">
          <div className="form-group">
            <label>From *</label>
            <input
              type="text"
              name="origin"
              value={formData.origin}
              onChange={handleChange}
              required
              placeholder="Starting location"
            />
          </div>

          <div className="form-group">
            <label>To *</label>
            <input
              type="text"
              name="destination"
              value={formData.destination}
              onChange={handleChange}
              required
              placeholder="Destination"
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Departure Date & Time *</label>
            <input
              type="datetime-local"
              name="departureTime"
              value={formData.departureTime}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Arrival Date & Time *</label>
            <input
              type="datetime-local"
              name="arrivalTime"
              value={formData.arrivalTime}
              onChange={handleChange}
              min={formData.departureTime} // Browser blocks picking a time before departure
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Vehicle Type *</label>
            <select
              name="vehicleType"
              value={formData.vehicleType}
              onChange={handleChange}
              required
            >
              <option value="BIKE">Bike</option>
              <option value="CAR">Car</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Available Seats *</label>
            <input
              type="number"
              name="totalSeats"
              value={formData.totalSeats}
              onChange={handleChange}
              min="1"
              max={maxSeatsFor(formData.vehicleType)} // Bike 1, car 8
              required
            />
          </div>

          <div className="form-group">
            <label>Price per Seat (₹) *</label>
            <input
              type="number"
              name="pricePerSeat"
              value={formData.pricePerSeat}
              onChange={handleChange}
              min="0"
              required
              placeholder="Price per seat"
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Vehicle Model</label>
            <input
              type="text"
              name="vehicleModel"
              value={formData.vehicleModel}
              onChange={handleChange}
              placeholder="e.g., Honda City"
            />
          </div>

          <div className="form-group">
            <label>Vehicle Number</label>
            <input
              type="text"
              name="vehicleNumber"
              value={formData.vehicleNumber}
              onChange={handleChange}
              placeholder="e.g., MH-12-AB-1234"
            />
          </div>
        </div>

        <div className="form-group">
          <label>Additional Information</label>
          <textarea
            name="additionalInfo"
            value={formData.additionalInfo}
            onChange={handleChange}
            rows="4"
            placeholder="Any additional details about the ride..."
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Creating...' : 'Post Ride'}
        </button>
      </form>
    </div>
  );
};

export default CreateRide;