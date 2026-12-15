import React, { useEffect, useState } from 'react'; // Core React hooks
import { useNavigate } from 'react-router-dom'; // Page changer used after posting
import { Loader2, Minus, Plus } from 'lucide-react'; // Spinner and stepper icons
import { rideService } from '../../services/rideService'; // Creates the ride
import { vehicleService } from '../../services/vehicleService'; // The driver's saved vehicles
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { Button } from '../ui/button'; // Shared button
import { Input } from '../ui/input'; // Shared text input
import LocationPicker from '../places/LocationPicker'; // Search a place, use my location, or set it on the map
import VehiclePicker from '../vehicles/VehiclePicker'; // "Which vehicle are you driving?"
import { EMPTY_VEHICLE, maxSeatsFor, validateVehicle } from '../../lib/vehicles'; // Vehicle rules
import { formatDuration } from '../../lib/format'; // "2h 30m"

const NEW = 'new'; // Vehicle choice meaning "a vehicle that is not saved yet"
const PIN_HINT = 'Pick a suggestion, use your location or drop a pin, so nearby passengers can find your ride.'; // Shown when only text was typed
const labelClass = 'text-[13px] font-semibold text-slate-600'; // Small label above each field
const errorClass = 'text-[13px] font-medium text-red-700'; // Red message under a field
const checkboxClass = 'mt-0.5 h-[18px] w-[18px] shrink-0 accent-indigo-600'; // Tick box look

// Air-conditioning choices; the driver does not have to pick one
const AC_OPTIONS = [
  { value: 'UNSPECIFIED', label: 'Not specified' },
  { value: 'ON', label: 'AC on' },
  { value: 'OFF', label: 'AC off' },
];

const pad = (n) => String(n).padStart(2, '0'); // 5 -> "05"

// Right now as "YYYY-MM-DDTHH:mm" in the driver's own time zone (the format datetime-local inputs use)
const nowLocal = () => {
  const d = new Date(); // Current moment
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Checks the ride part of the form and returns an object of error messages (empty object = valid)
const validateRide = ({ origin, destination, departureTime, arrivalTime, price }) => {
  const errors = {}; // Collects one message per bad field
  if (!origin.trim()) errors.origin = 'Enter the starting place';
  if (!destination.trim()) errors.destination = 'Enter the destination';
  if (origin.trim() && destination.trim() && origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
    errors.destination = 'Destination must be different from the starting place';
  }
  if (!departureTime) errors.departureTime = 'Choose when you leave';
  else if (departureTime < nowLocal()) errors.departureTime = 'Departure must be in the future'; // Text comparison works for this format
  if (!arrivalTime) errors.arrivalTime = 'Choose when you arrive';
  else if (departureTime && arrivalTime <= departureTime) errors.arrivalTime = 'Arrival must be after departure';
  const amount = Number(price); // The price box holds digits only
  if (!price || !Number.isInteger(amount) || amount < 1 || amount > 99999) errors.price = 'Enter a price from 1 to 99999';
  return errors;
};

// A white rounded card with a heading, used for each part of the form
const Section = ({ title, hint, children }) => (
  <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    <div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {hint && <p className="text-sm text-slate-600">{hint}</p>}
    </div>
    {children}
  </section>
);

// A label, its input and an optional error message
const Field = ({ id, label, error, className = '', children }) => (
  <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
    <label htmlFor={id} className={labelClass}>{label}</label>
    {children}
    {error && <span className={errorClass}>{error}</span>}
  </div>
);

// A tick box with a title and one line of explanation
const TickRow = ({ checked, onChange, title, description }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50/50">
    <input type="checkbox" className={checkboxClass} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>
      <span className="block text-[15px] font-semibold text-slate-900">{title}</span>
      <span className="block text-[13px] text-slate-600">{description}</span>
    </span>
  </label>
);

// The "Post a ride" screen
const CreateRide = () => {
  const navigate = useNavigate(); // Page changer
  const toast = useToast(); // Pop-up messages

  // Route, times, price and notes
  const [form, setForm] = useState({ origin: '', destination: '', originLat: null, originLng: null, destinationLat: null, destinationLng: null, departureTime: '', arrivalTime: '', price: '', notes: '' });
  const [seats, setSeats] = useState(1); // Seats offered (limited by the vehicle below)
  const [prefs, setPrefs] = useState({ womenOnly: false, noSmoking: false, maxTwoInBack: false, ac: 'UNSPECIFIED' }); // Optional ride rules
  const [saved, setSaved] = useState([]); // The driver's saved vehicles
  const [loadingVehicles, setLoadingVehicles] = useState(true); // True until the saved list has loaded
  const [selectedId, setSelectedId] = useState(NEW); // A saved vehicle's id, or NEW
  const [draft, setDraft] = useState(EMPTY_VEHICLE); // Form values for a new vehicle
  const [saveDraft, setSaveDraft] = useState(true); // Keep the new vehicle for next time
  const [showErrors, setShowErrors] = useState(false); // Errors appear only after the first submit attempt
  const [submitting, setSubmitting] = useState(false); // True while the ride is being sent
  const [serverError, setServerError] = useState(''); // Reason the server gave when posting failed

  // Load the saved vehicles once and offer the most recently used one first
  useEffect(() => {
    let cancelled = false; // Stops updates if the page was left meanwhile
    vehicleService.list()
      .then((list) => {
        if (cancelled) return;
        setSaved(list); // Show the saved list
        if (list.length > 0) setSelectedId(list[0].id); // Most recently used vehicle is pre-selected
      })
      .catch((error) => console.error('Failed to load saved vehicles:', error)) // The driver can still type a vehicle by hand
      .finally(() => { if (!cancelled) setLoadingVehicles(false); }); // Ready to show the form
    return () => { cancelled = true; };
  }, []);

  // ---------- Derived values ----------
  const selectedVehicle = saved.find((v) => v.id === selectedId) || null; // The chosen saved vehicle, if any
  const vehicle = selectedVehicle || draft; // Whichever vehicle this ride will use
  const maxSeats = maxSeatsFor(vehicle.vehicleType); // Bike 1, car 8
  const seatCount = Math.min(seats, maxSeats); // Never above what the vehicle can carry
  const rideErrors = validateRide(form); // Problems in the ride part
  const vehicleErrors = selectedVehicle ? {} : validateVehicle(draft); // Problems in a new vehicle form
  const hasErrors = Object.keys(rideErrors).length > 0 || Object.keys(vehicleErrors).length > 0; // Anything wrong?
  const tripMinutes = form.departureTime && form.arrivalTime && form.arrivalTime > form.departureTime
    ? Math.round((new Date(form.arrivalTime) - new Date(form.departureTime)) / 60000) : 0; // Trip length for the hint
  const priceNumber = Number(form.price) || 0; // Price as a number for the earnings hint
  const shown = (error) => (showErrors ? error : undefined); // Show an error only after a submit attempt

  // ---------- Handlers ----------
  const setField = (name, value) => setForm((previous) => ({ ...previous, [name]: value })); // Updates one form field
  // Stores a chosen place: the name shown in the box plus its exact map point (null until one is chosen)
  const setPlace = (key, place) => setForm((previous) => ({ ...previous, [key]: place.text, [`${key}Lat`]: place.lat, [`${key}Lng`]: place.lng }));
  const setPref = (name, value) => setPrefs((previous) => ({ ...previous, [name]: value })); // Updates one preference

  // A saved vehicle was edited: replace it in the list
  const savedUpdated = (updated) => setSaved((previous) => previous.map((v) => (v.id === updated.id ? updated : v)));

  // A saved vehicle was deleted: drop it, and move the choice if it was the selected one
  const savedRemoved = (id) => {
    const remaining = saved.filter((v) => v.id !== id); // The list without it
    setSaved(remaining); // Show the shorter list
    if (selectedId === id) setSelectedId(remaining.length > 0 ? remaining[0].id : NEW); // Choose another, or a blank form
  };

  // Validates everything and posts the ride
  const handleSubmit = async (e) => {
    e.preventDefault(); // Stop the browser from reloading the page
    setServerError(''); // Clear an old message
    if (hasErrors) {
      setShowErrors(true); // Reveal the error messages
      toast.error('Please fix the highlighted fields'); // Tell the driver why nothing happened
      return;
    }
    setSubmitting(true); // Lock the button
    try {
      await rideService.createRide({
        origin: form.origin.trim(), // Cleaned place names
        destination: form.destination.trim(),
        originLat: form.originLat, // Exact map points (null when the driver only typed a name)
        originLng: form.originLng,
        destinationLat: form.destinationLat,
        destinationLng: form.destinationLng,
        departureTime: form.departureTime, // "YYYY-MM-DDTHH:mm" is what the backend expects
        arrivalTime: form.arrivalTime,
        vehicleType: vehicle.vehicleType, // CAR or BIKE
        vehicleModel: vehicle.model.trim(), // Model, number and colour of the chosen vehicle
        vehicleNumber: vehicle.number,
        vehicleColor: vehicle.color.trim(), // Typed freely; the server tidies the capitals
        totalSeats: seatCount, // Seats offered
        pricePerSeat: Number(form.price), // Digits only, so this is a whole number
        womenOnly: prefs.womenOnly,
        noSmoking: prefs.noSmoking,
        maxTwoInBack: vehicle.vehicleType === 'CAR' && prefs.maxTwoInBack, // Bikes have no back seat
        acOn: prefs.ac === 'ON' ? true : prefs.ac === 'OFF' ? false : null, // null = not specified
        additionalInfo: form.notes.trim(),
        savedVehicleId: selectedVehicle ? selectedVehicle.id : null, // Tells the server which saved vehicle was used
        saveVehicle: !selectedVehicle && saveDraft, // Keep a newly typed vehicle for next time
      });
      toast.success('Your ride is posted'); // Confirm
      navigate('/my-rides'); // Show it in the driver's list
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to create ride'; // The server's reason, or a generic one
      setServerError(message); // Keep it on screen (pop-ups disappear)
      toast.error(message); // Also pop it up
    } finally {
      setSubmitting(false); // Unlock the button
    }
  };

  const stepButton = 'flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui mx-auto w-full max-w-[760px] px-4 pb-16 pt-8 sm:px-8">
      <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900">Post a ride</h1>
      <p className="mb-6 mt-1 text-[17px] text-slate-600">Tell passengers where you are going and what to expect.</p>

      <form onSubmit={handleSubmit} noValidate aria-label="Post a ride" className="flex flex-col gap-5">
        {/* ---------- Route ---------- */}
        <Section title="Route">
          <div className="flex flex-wrap gap-3">
            <Field id="ride-origin" label="From" error={shown(rideErrors.origin)} className="flex-[1_1_240px]">
              <LocationPicker id="ride-origin" value={{ text: form.origin, lat: form.originLat, lng: form.originLng }} onChange={(place) => setPlace('origin', place)} placeholder="Starting place" invalid={!!shown(rideErrors.origin)} unpinnedHint={PIN_HINT} />
            </Field>
            <Field id="ride-destination" label="To" error={shown(rideErrors.destination)} className="flex-[1_1_240px]">
              <LocationPicker id="ride-destination" value={{ text: form.destination, lat: form.destinationLat, lng: form.destinationLng }} onChange={(place) => setPlace('destination', place)} placeholder="Destination" invalid={!!shown(rideErrors.destination)} unpinnedHint={PIN_HINT} />
            </Field>
          </div>
        </Section>

        {/* ---------- Times ---------- */}
        <Section title="When" hint={tripMinutes > 0 ? `Trip length: ${formatDuration(tripMinutes)}` : 'Choose when you leave and when you expect to arrive.'}>
          <div className="flex flex-wrap gap-3">
            <Field id="ride-departure" label="Departure" error={shown(rideErrors.departureTime)} className="flex-[1_1_240px]">
              <Input id="ride-departure" type="datetime-local" value={form.departureTime} min={nowLocal()} onChange={(e) => setField('departureTime', e.target.value)} aria-invalid={!!shown(rideErrors.departureTime)} />
            </Field>
            <Field id="ride-arrival" label="Arrival" error={shown(rideErrors.arrivalTime)} className="flex-[1_1_240px]">
              <Input id="ride-arrival" type="datetime-local" value={form.arrivalTime} min={form.departureTime || nowLocal()} onChange={(e) => setField('arrivalTime', e.target.value)} aria-invalid={!!shown(rideErrors.arrivalTime)} />
            </Field>
          </div>
        </Section>

        {/* ---------- Vehicle ---------- */}
        <Section title="Vehicle" hint={saved.length > 0 ? 'Is this the vehicle you are driving?' : 'Passengers use these details to recognise your vehicle.'}>
          {loadingVehicles ? (
            <div role="status" aria-label="Loading vehicles" className="h-28 animate-pulse rounded-xl bg-slate-100" />
          ) : (
            <VehiclePicker
              saved={saved}
              selectedId={selectedId}
              onSelect={setSelectedId}
              draft={draft}
              onDraftChange={(patch) => setDraft((previous) => ({ ...previous, ...patch }))}
              draftErrors={vehicleErrors}
              showErrors={showErrors}
              saveDraft={saveDraft}
              onSaveDraftChange={setSaveDraft}
              onSavedUpdated={savedUpdated}
              onSavedRemoved={savedRemoved}
            />
          )}
        </Section>

        {/* ---------- Seats and price ---------- */}
        <Section title="Seats and price">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span id="seats-label" className="block text-[15px] font-semibold text-slate-900">Seats offered</span>
              <span className="block text-[13px] text-slate-600">{maxSeats === 1 ? 'A bike carries one passenger.' : `Up to ${maxSeats} for a car.`}</span>
            </div>
            <div role="group" aria-labelledby="seats-label" className="flex items-center gap-3">
              <button type="button" aria-label="Fewer seats" disabled={seatCount <= 1} onClick={() => setSeats(seatCount - 1)} className={stepButton}>
                <Minus className="h-5 w-5" aria-hidden="true" />
              </button>
              <span aria-live="polite" className="w-6 text-center text-lg font-semibold text-slate-900">{seatCount}</span>
              <button type="button" aria-label="More seats" disabled={seatCount >= maxSeats} onClick={() => setSeats(seatCount + 1)} className={stepButton}>
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <Field id="ride-price" label="Price per seat" error={shown(rideErrors.price)}>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-slate-500">₹</span>
              <Input
                id="ride-price"
                type="text" // Not type=number, so there are no up/down arrows
                inputMode="numeric" // Number keypad on phones
                pattern="[0-9]*"
                maxLength={5}
                value={form.price}
                onChange={(e) => setField('price', e.target.value.replace(/\D/g, '').replace(/^0+/, ''))} // Digits only, no leading zeros
                placeholder="e.g. 250"
                className="pl-8"
                aria-invalid={!!shown(rideErrors.price)}
                autoComplete="off"
              />
            </div>
            {priceNumber > 0 && <span className="text-[13px] text-slate-600">Up to ₹{priceNumber * seatCount} if {seatCount === 1 ? 'the seat fills' : `all ${seatCount} seats fill`}.</span>}
          </Field>
        </Section>

        {/* ---------- Optional ride rules ---------- */}
        <Section title="Ride preferences" hint="Optional. Passengers see these on your ride.">
          <div className="flex flex-col gap-3">
            <TickRow checked={prefs.womenOnly} onChange={(v) => setPref('womenOnly', v)} title="Women only" description="Only women can book this ride." />
            <TickRow checked={prefs.noSmoking} onChange={(v) => setPref('noSmoking', v)} title="No smoking" description="Smoking is not allowed in the vehicle." />
            {vehicle.vehicleType === 'CAR' && ( // Only cars have a back seat
              <TickRow checked={prefs.maxTwoInBack} onChange={(v) => setPref('maxTwoInBack', v)} title="Max 2 in the back" description="No more than two passengers share the back seat, so everyone has room." />
            )}
          </div>
          <div role="radiogroup" aria-label="Air conditioning" className="flex flex-col gap-2">
            <span className={labelClass}>Air conditioning</span>
            <div className="flex flex-wrap gap-2">
              {AC_OPTIONS.map((option) => {
                const chosen = prefs.ac === option.value; // Is this the selected option?
                return (
                  <label
                    key={option.value}
                    className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] font-medium focus-within:ring-2 focus-within:ring-indigo-600/40 ${chosen ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
                  >
                    <input type="radio" name="ac" className="sr-only" value={option.value} checked={chosen} onChange={() => setPref('ac', option.value)} />
                    {option.label}
                  </label>
                );
              })}
            </div>
          </div>
        </Section>

        {/* ---------- Notes ---------- */}
        <Section title="Anything else?" hint="Optional. For example luggage space, pickup spot or music.">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ride-notes" className="sr-only">Notes for passengers</label>
            <textarea
              id="ride-notes"
              rows={4}
              maxLength={255}
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Add any details passengers should know"
              className="w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/30"
            />
            <span className="self-end text-[13px] text-slate-500">{form.notes.length}/255</span>
          </div>
        </Section>

        {serverError && <p role="alert" className="text-[15px] font-medium text-red-700">{serverError}</p>}

        <Button type="submit" size="lg" className="w-full" disabled={submitting || loadingVehicles}>
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              Posting ride
            </>
          ) : (
            'Post ride'
          )}
        </Button>
      </form>
    </div>
  );
};

export default CreateRide; // Used by the /create-ride route
