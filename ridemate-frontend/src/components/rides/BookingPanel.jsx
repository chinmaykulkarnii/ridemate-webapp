import React, { useEffect, useState } from 'react'; // Core React hooks
import { useNavigate } from 'react-router-dom'; // Redirect after a successful request
import { Loader2, Minus, Plus } from 'lucide-react'; // Stepper and spinner icons
import { useAuth } from '../../context/AuthContext'; // Logged-in user (to pre-fill the first passenger)
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { authService } from '../../services/authService'; // Gives the account holder's gender for the pre-fill
import { bookingService } from '../../services/bookingService'; // Creates the booking
import { passengerService } from '../../services/passengerService'; // Saved passengers
import { Button } from '../ui/button'; // Shared button
import PassengerPicker from '../passengers/PassengerPicker'; // Saved list + forms for new passengers
import { EMPTY_PASSENGER, passengerKey, validatePassenger } from '../../lib/passengers'; // Shared rules

const MAX_DRAFTS = 8; // A ride never has more than 8 seats, so 8 forms are the most we ever need
const blankDraft = () => ({ ...EMPTY_PASSENGER, save: true }); // A new empty form, "save for next time" ticked
const clamp = (value, low, high) => Math.min(high, Math.max(low, value)); // Keeps a number inside a range

// The "Request this ride" box: choose seats, say who is travelling, see the price and send the request
const BookingPanel = ({ ride, initialSeats }) => {
  const { user } = useAuth(); // Logged-in user
  const toast = useToast(); // Pop-up messages
  const navigate = useNavigate(); // Page changer

  const [seats, setSeats] = useState(clamp(initialSeats || 1, 1, ride.availableSeats)); // Starts from the search, never above the free seats
  const [saved, setSaved] = useState([]); // The user's saved passengers
  const [loadingSaved, setLoadingSaved] = useState(true); // True until the saved list has loaded
  const [picked, setPicked] = useState([]); // Ids of saved passengers ticked for this booking
  const [drafts, setDrafts] = useState(() => Array.from({ length: MAX_DRAFTS }, blankDraft)); // Forms for new passengers
  const [showErrors, setShowErrors] = useState(false); // Errors appear only after the first submit attempt
  const [submitting, setSubmitting] = useState(false); // True while the request is being sent

  // Load saved passengers once. With none saved, pre-fill the first form with the account holder; otherwise tick the oldest saved one.
  useEffect(() => {
    let cancelled = false; // Stops updates if the page was left meanwhile
    const load = async () => {
      let list = []; // Saved passengers (stay empty if the call fails)
      try {
        list = await passengerService.list(); // GET /passengers
      } catch (error) {
        console.error('Failed to load saved passengers:', error); // The user can still type details by hand
      }
      if (cancelled) return;
      setSaved(list); // Show the saved list
      if (list.length > 0) {
        setPicked([list[0].id]); // Oldest saved passenger is normally the account holder
      } else {
        let gender = ''; // Account holder's gender, if known
        try {
          const me = await authService.getCurrentUser(); // GET /users/me
          gender = me.gender || '';
        } catch (error) {
          console.error('Failed to load profile:', error); // Pre-fill just skips the gender
        }
        if (cancelled) return;
        setDrafts((previous) =>
          previous.map((draft, index) =>
            index === 0 ? { ...draft, name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(), gender } : draft
          )
        );
      }
      setLoadingSaved(false); // Ready to show the form
    };
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Derived values ----------
  const draftCount = Math.max(0, seats - picked.length); // Seats that still need a new passenger form
  const visibleDrafts = drafts.slice(0, draftCount); // The forms actually shown
  const pickedPeople = saved.filter((person) => picked.includes(person.id)); // Saved passengers that are ticked

  // Validate every shown form, and flag a person added twice (same name, age and gender)
  const seen = new Set(pickedPeople.map(passengerKey)); // Identities already used
  const draftErrors = visibleDrafts.map((draft) => {
    const errors = validatePassenger(draft); // Field errors for this form
    if (Object.keys(errors).length === 0) {
      const key = passengerKey(draft); // Identity of this form's person
      if (seen.has(key)) errors.name = 'This passenger is already added'; // Duplicate
      else seen.add(key); // First time seen
    }
    return errors;
  });
  const hasErrors = draftErrors.some((errors) => Object.keys(errors).length > 0); // Is anything wrong?
  const total = seats * ride.pricePerSeat; // Price of the whole booking
  // On a women-only ride every traveller must be female (the server checks this too)
  const womenOnlyBlocked = ride.womenOnly === true && [...pickedPeople, ...visibleDrafts].some((p) => p.gender && p.gender !== 'FEMALE');

  // ---------- Handlers ----------
  // Changes the seat count; ticked people beyond the new count are dropped
  const changeSeats = (next) => {
    const count = clamp(next, 1, ride.availableSeats); // Stay between 1 and the free seats
    setSeats(count); // Store the new count
    setPicked((previous) => previous.slice(0, count)); // Keep only as many ticks as seats
  };

  // Ticks or unticks a saved passenger (cannot tick more people than seats)
  const togglePicked = (id) =>
    setPicked((previous) =>
      previous.includes(id) ? previous.filter((x) => x !== id) : previous.length < seats ? [...previous, id] : previous
    );

  // Updates one field of one new-passenger form
  const changeDraft = (index, patch) =>
    setDrafts((previous) => previous.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));

  // A saved passenger was edited: replace it in the list
  const savedUpdated = (updated) =>
    setSaved((previous) => previous.map((person) => (person.id === updated.id ? updated : person)));

  // A saved passenger was deleted: drop it from the list and from the ticks
  const savedRemoved = (id) => {
    setSaved((previous) => previous.filter((person) => person.id !== id));
    setPicked((previous) => previous.filter((x) => x !== id));
  };

  // Sends the booking request
  const submit = async () => {
    if (womenOnlyBlocked) {
      toast.error('This is a women-only ride, so every passenger must be a woman'); // Explain the rule
      return;
    }
    if (hasErrors) {
      setShowErrors(true); // Reveal the error messages
      toast.error('Please complete the passenger details'); // Tell the user why nothing happened
      return;
    }
    setSubmitting(true); // Lock the button
    try {
      const passengers = [
        ...pickedPeople.map((p) => ({ name: p.name, age: p.age, gender: p.gender })), // Ticked saved passengers
        ...visibleDrafts.map((d) => ({ name: d.name.trim(), age: Number(d.age), gender: d.gender })), // New passengers
      ];
      await bookingService.createBooking({ rideId: ride.id, seatsBooked: seats, passengers }); // POST /bookings

      // Remember the new passengers for next time; this is best effort and must never undo the booking
      for (const draft of visibleDrafts) {
        if (!draft.save) continue; // The user did not want this one saved
        try {
          await passengerService.add({ name: draft.name.trim(), age: Number(draft.age), gender: draft.gender });
        } catch (error) {
          // Already saved or the list is full: nothing to do
        }
      }

      // The booking is PENDING: the driver still has to accept, so the wording must not promise a seat
      toast.success('Request sent. The driver will confirm your booking shortly.');
      navigate('/bookings'); // Show the booking in the list
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create booking'); // Show the server's reason
    } finally {
      setSubmitting(false); // Unlock the button
    }
  };

  const stepButton = 'flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <section aria-label="Request this ride" className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Title and price per seat */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Request this ride</h2>
        <p className="text-sm text-slate-600">₹{ride.pricePerSeat} per seat · {ride.availableSeats} free</p>
      </div>

      {/* Seat stepper: starts from the search, capped at the free seats */}
      <div className="flex items-center justify-between gap-3">
        <span id="seat-stepper-label" className="text-[15px] font-semibold text-slate-900">Seats</span>
        <div role="group" aria-labelledby="seat-stepper-label" className="flex items-center gap-3">
          <button type="button" aria-label="Fewer seats" disabled={seats <= 1} onClick={() => changeSeats(seats - 1)} className={stepButton}>
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
          <span aria-live="polite" className="w-6 text-center text-lg font-semibold text-slate-900">{seats}</span>
          <button type="button" aria-label="More seats" disabled={seats >= ride.availableSeats} onClick={() => changeSeats(seats + 1)} className={stepButton}>
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Who is travelling */}
      {loadingSaved ? (
        <div role="status" aria-label="Loading passengers" className="h-28 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <PassengerPicker
          seats={seats}
          saved={saved}
          picked={picked}
          drafts={visibleDrafts}
          draftErrors={draftErrors}
          showErrors={showErrors}
          onTogglePicked={togglePicked}
          onDraftChange={changeDraft}
          onSavedUpdated={savedUpdated}
          onSavedRemoved={savedRemoved}
        />
      )}

      {/* Women-only rides: state the rule up front, and turn red if a traveller breaks it */}
      {ride.womenOnly && (
        <p role={womenOnlyBlocked ? 'alert' : undefined} className={`text-[13px] font-medium ${womenOnlyBlocked ? 'text-red-700' : 'text-slate-600'}`}>
          Women-only ride: every passenger must be a woman.
        </p>
      )}

      {/* Price summary */}
      <div className="flex flex-col gap-1.5 border-t border-slate-200 pt-4">
        <div className="flex justify-between text-[15px] text-slate-600">
          <span>₹{ride.pricePerSeat} × {seats} seat{seats === 1 ? '' : 's'}</span>
          <span>₹{total}</span>
        </div>
        <div className="flex justify-between text-lg font-bold text-slate-900">
          <span>Total</span>
          <span>₹{total}</span>
        </div>
      </div>

      <Button size="lg" className="w-full" disabled={submitting || loadingSaved} onClick={submit}>
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Sending request
          </>
        ) : (
          'Request booking'
        )}
      </Button>
      <p className="text-[13px] leading-relaxed text-slate-600">The driver has to accept your request before the seats are reserved.</p>
    </section>
  );
};

export default BookingPanel; // Used by RideDetails
