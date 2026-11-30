import React, { useState } from 'react'; // useState keeps the seat editor's local state
import { Button } from '../ui/button'; // Shared button with ready-made variants
import { Badge } from '../ui/badge'; // Shared pill-shaped label
import { Input } from '../ui/input'; // Shared text/number input
import { RouteTimeline } from '../ui/route-timeline'; // Times, dots and places
import { formatDay } from '../../lib/format'; // "Mon, 30 Nov"
import BookingRequests from './BookingRequests'; // Pending requests panel
import ConfirmedPassengers from './ConfirmedPassengers'; // Already-confirmed passengers

// "CAR" -> "Car", "BIKE" -> "Bike"
const vehicleLabel = (type) => (type ? type.charAt(0) + type.slice(1).toLowerCase() : '');

// One ride the driver posted, with its seat meter, actions, booking requests and confirmed passengers
const MyRideCard = ({
  ride, // The ride to show
  focused, // True when a notification pointed to this ride
  state, // 'upcoming' | 'past' | 'cancelled'
  pending, // Pending bookings of this ride (already sorted, oldest first)
  confirmed, // Confirmed bookings of this ride
  busyId, // Id of the request currently being sent to the server
  error, // Error text for this ride, if any
  onAccept, // Called with a booking to accept it
  onDecline, // Called with a booking to decline it
  onCancel, // Called to cancel the whole ride
  onSaveSeats, // Called with (ride, seats); resolves true when saved
}) => {
  const [editing, setEditing] = useState(false); // Is the seat editor open?
  const [seatsInput, setSeatsInput] = useState(ride.totalSeats); // Value typed in the seats box

  const changeable = state === 'upcoming'; // Only upcoming, active rides can be edited or cancelled
  const confirmedSeats = ride.totalSeats - ride.availableSeats; // Seats already held by passengers
  const minSeats = Math.max(1, confirmedSeats); // Cannot go below what is already confirmed
  const maxSeats = ride.vehicleType === 'BIKE' ? 1 : 8; // Same cap as the backend

  // Pick the status chip shown at the top right of the card
  let statusChip; // Will hold a <Badge>
  if (state === 'cancelled') statusChip = <Badge variant="destructive">Cancelled</Badge>;
  else if (state === 'past') statusChip = <Badge variant="secondary">Completed</Badge>;
  else if (pending.length > 0)
    statusChip = (
      <Badge variant="warning" className="px-3 py-1.5">
        {pending.length} {pending.length === 1 ? 'request needs' : 'requests need'} your reply
      </Badge>
    );
  else statusChip = <Badge variant="secondary">{confirmed.length > 0 ? 'No pending requests' : 'No requests yet'}</Badge>;

  // Opens the seat editor starting from the current total
  const openEditor = () => {
    setSeatsInput(ride.totalSeats); // Reset the box to the saved value
    setEditing(true); // Show the editor
  };

  // Sends the new total; closes the editor only when the server accepted it
  const save = async () => {
    const saved = await onSaveSeats(ride, seatsInput); // true when saved
    if (saved) setEditing(false); // Close the editor on success
  };

  return (
    <article
      id={`ride-${ride.id}`} // Lets a notification link scroll straight to this ride
      aria-label={`${ride.origin} to ${ride.destination} ride`} // Names the card for screen readers
      className={`flex flex-col gap-5 rounded-2xl bg-white p-5 sm:p-6 ${
        focused
          ? 'border-2 border-indigo-600 ring-4 ring-indigo-100' // Highlight the ride the notification pointed to
          : 'border border-slate-200' // Normal card
      }`}
    >
      {/* Top row: route on the left, status and ride facts on the right */}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <RouteTimeline
          departAt={ride.departureTime}
          arriveAt={ride.arrivalTime}
          durationMinutes={ride.duration}
          origin={ride.origin}
          destination={ride.destination}
        />
        <div className="flex flex-col items-start gap-2.5 sm:items-end">
          {statusChip}
          <span className="text-sm text-slate-600">
            {formatDay(ride.departureTime)} · {vehicleLabel(ride.vehicleType)} · ₹{ride.pricePerSeat} per seat
          </span>
        </div>
      </div>

      {/* Seat meter and ride actions (only while the ride can still change) */}
      {state !== 'cancelled' && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {/* One bar per seat: indigo = confirmed, grey = free */}
          <div className="flex items-center gap-3">
            <div className="flex gap-1" aria-hidden="true">
              {Array.from({ length: ride.totalSeats }).map((_, index) => (
                <span
                  key={index} // Position is a safe key for a fixed-length list
                  className={`h-2 w-7 rounded ${index < confirmedSeats ? 'bg-indigo-600' : 'bg-slate-200'}`}
                />
              ))}
            </div>
            <span className="text-sm text-slate-600">
              {confirmedSeats} of {ride.totalSeats} seats confirmed · {ride.availableSeats} free
            </span>
          </div>

          {/* Edit seats / Cancel ride, or the inline seat editor while editing */}
          {changeable &&
            (editing ? (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`seats-${ride.id}`} className="text-sm font-medium text-slate-700">
                  Total seats
                </label>
                <Input
                  id={`seats-${ride.id}`}
                  type="number"
                  min={minSeats}
                  max={maxSeats}
                  value={seatsInput}
                  onChange={(e) => setSeatsInput(e.target.value)}
                  className="h-11 w-20"
                />
                <Button onClick={save}>Save</Button>
                <Button variant="outline" onClick={() => setEditing(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={openEditor}>
                  Edit seats
                </Button>
                <Button variant="dangerGhost" onClick={() => onCancel(ride)}>
                  Cancel ride
                </Button>
              </div>
            ))}
        </div>
      )}

      {/* Helper under the editor so the limit is clear before saving */}
      {editing && (
        <p className="-mt-2 text-[13px] text-slate-600">
          Minimum {minSeats} (already confirmed), maximum {maxSeats}.
        </p>
      )}

      {/* Server error for this ride (for example "cannot reduce below confirmed seats") */}
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Requests the driver still has to answer (upcoming rides only) */}
      {changeable && (
        <BookingRequests ride={ride} requests={pending} busyId={busyId} onAccept={onAccept} onDecline={onDecline} />
      )}

      {/* Passengers who are already coming, visible on upcoming and past rides */}
      {state !== 'cancelled' && <ConfirmedPassengers confirmed={confirmed} />}
    </article>
  );
};

export default MyRideCard; // Used by RideList
