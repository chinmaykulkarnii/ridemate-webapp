import React, { useState } from 'react'; // useState holds the form, results and filters
import { Loader2, SearchX, Search as SearchIcon } from 'lucide-react'; // Spinner and empty-state icons
import { rideService } from '../../services/rideService'; // Ride API calls
import { useToast } from '../../context/ToastContext'; // Error pop-ups
import { Button } from '../ui/button'; // Shared button
import { Input } from '../ui/input'; // Shared input
import { formatDay } from '../../lib/format'; // "Mon, 30 Nov"
import RideCard from './RideCard'; // One result
import LocationPicker from '../places/LocationPicker'; // Search a place, use my location, or set it on the map
import './SearchRides.css'; // Kept loaded on purpose: Login, Signup, Profile and CreateRide still use its shared form styles

// Today as YYYY-MM-DD in the user's own time zone (used as the default and minimum date)
const todayString = () => new Date().toLocaleDateString('en-CA');

// Departure-time buckets for the sidebar; "any" shows everything
const TIME_BUCKETS = [
  { key: 'any', label: 'Any time', test: () => true },
  { key: 'morning', label: 'Morning, before 12:00', test: (hour) => hour < 12 },
  { key: 'afternoon', label: 'Afternoon, 12:00 to 18:00', test: (hour) => hour >= 12 && hour < 18 },
  { key: 'evening', label: 'Evening, after 18:00', test: (hour) => hour >= 18 },
];

// Ways to order the results; "best" keeps the server's order (nearest pickup first when a pickup point was pinned)
const SORTS = {
  best: { compare: () => 0 },
  earliest: { compare: (a, b) => new Date(a.departureTime) - new Date(b.departureTime) },
  cheapest: { compare: (a, b) => a.pricePerSeat - b.pricePerSeat },
};

// Label above each form field
const labelClass = 'text-[13px] font-semibold text-slate-600';

const SearchRides = () => {
  // What the passenger typed into the search card
  const [filters, setFilters] = useState({
    origin: '',
    destination: '',
    originLat: null, // Exact points, filled when the user picks a suggestion, uses GPS or drops a pin
    originLng: null,
    destinationLat: null,
    destinationLng: null,
    departureDate: todayString(), // Default to today, like the design
    seatsRequired: 1,
  });
  // Sidebar refinements, applied to the results already loaded (no new request needed)
  const [refine, setRefine] = useState({ car: true, bike: true, time: 'any', womenOnly: false, noSmoking: false, maxTwoInBack: false, sort: 'best' });
  const [rides, setRides] = useState([]); // Results from the server
  const [loading, setLoading] = useState(false); // True while searching
  const [searched, setSearched] = useState(false); // False until the first search
  const [query, setQuery] = useState(null); // The route/date that produced the current results
  const toast = useToast(); // Pop-up messages

  // Keeps the search form in sync with what is typed
  const handleChange = (e) => {
    const { name, value } = e.target; // Which field changed and its new value
    setFilters({ ...filters, [name]: value }); // Copy the old values and replace the changed one
  };

  // Stores a chosen place: the text in the box plus its exact map point (null until one is chosen)
  const setPlace = (key, place) => setFilters((previous) => ({ ...previous, [key]: place.text, [`${key}Lat`]: place.lat, [`${key}Lng`]: place.lng }));

  // Updates one sidebar refinement (checkbox or radio)
  const handleRefine = (e) => {
    const { name, type, checked, value } = e.target; // Which control changed
    setRefine({ ...refine, [name]: type === 'checkbox' ? checked : value }); // Checkboxes store true/false, radios store text
  };

  // Runs the search against the server
  const handleSearch = async (e) => {
    e.preventDefault(); // Stop the browser from reloading the page

    if (!filters.origin.trim() || !filters.destination.trim()) {
      toast.error('Please enter both origin and destination'); // Both places are required
      return;
    }

    setLoading(true); // Show the loading state
    setSearched(true); // Reveal the results area

    try {
      const params = {
        origin: filters.origin.trim(),
        destination: filters.destination.trim(),
        date: filters.departureDate, // Sent to the backend as ?date=YYYY-MM-DD
        seatsRequired: filters.seatsRequired,
      };
      const geo = filters.originLat != null && filters.originLng != null; // Was an exact pickup point chosen?
      if (geo) { // Then the backend searches by distance and returns the nearest pickups first
        params.originLat = filters.originLat;
        params.originLng = filters.originLng;
        if (filters.destinationLat != null && filters.destinationLng != null) { // Optional exact drop point
          params.destinationLat = filters.destinationLat;
          params.destinationLng = filters.destinationLng;
        }
      }
      const data = await rideService.searchRides(params);

      // The API may return a plain array or an object holding one
      let ridesArray = [];
      if (Array.isArray(data)) ridesArray = data;
      else if (data && Array.isArray(data.rides)) ridesArray = data.rides;

      setRides(ridesArray); // Store results
      setQuery({ origin: filters.origin.trim(), destination: filters.destination.trim(), date: filters.departureDate, seats: Number(filters.seatsRequired) || 1, geo }); // Remember what was searched for the heading and the seat count
    } catch (error) {
      console.error('Search failed:', error); // Keep a trace for debugging
      toast.error('Search failed. Please try again.'); // Tell the user
      setRides([]); // Clear stale results
    } finally {
      setLoading(false); // Hide the loading state
    }
  };

  // Apply the sidebar refinements to the loaded results
  const bucket = TIME_BUCKETS.find((b) => b.key === refine.time) || TIME_BUCKETS[0]; // Active time bucket
  const visibleRides = rides.filter((ride) => {
    const vehicleOk = ride.vehicleType === 'BIKE' ? refine.bike : refine.car; // Vehicle checkboxes
    const timeOk = bucket.test(new Date(ride.departureTime).getHours()); // Departure-time radio
    const womenOk = !refine.womenOnly || ride.womenOnly === true; // Only women-only rides when ticked
    const smokeOk = !refine.noSmoking || ride.noSmoking === true; // Only no-smoking rides when ticked
    const backOk = !refine.maxTwoInBack || ride.maxTwoInBack === true; // Only max-2-in-back rides when ticked
    return vehicleOk && timeOk && womenOk && smokeOk && backOk; // A ride must pass every refinement
  }).sort((SORTS[refine.sort] || SORTS.best).compare); // Re-order (stable: "best" keeps the server's order)

  // Reusable styling for a sidebar checkbox / radio row
  const optionClass = 'flex min-h-8 cursor-pointer items-center gap-2.5 text-[15px] text-slate-900';

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui">
      {/* Hero band */}
      <section className="bg-indigo-50">
        <div className="mx-auto max-w-[1200px] px-4 pb-[76px] pt-12 sm:px-8">
          <h1 className="mb-2 text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
            Find a ride that fits your day
          </h1>
          <p className="text-[17px] text-slate-600">Share the journey, split the cost.</p>
        </div>
      </section>

      {/* Search card overlapping the hero */}
      <div className="relative mx-auto -mt-11 max-w-[1200px] px-4 sm:px-8">
        <form
          onSubmit={handleSearch}
          aria-label="Search rides"
          className="flex flex-wrap items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
        >
          <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-1.5">
            <label htmlFor="origin" className={labelClass}>Leaving from</label>
            <LocationPicker id="origin" value={{ text: filters.origin, lat: filters.originLat, lng: filters.originLng }} onChange={(place) => setPlace('origin', place)} placeholder="Area, street, tower or landmark" required />
          </div>
          <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-1.5">
            <label htmlFor="destination" className={labelClass}>Going to</label>
            <LocationPicker id="destination" value={{ text: filters.destination, lat: filters.destinationLat, lng: filters.destinationLng }} onChange={(place) => setPlace('destination', place)} placeholder="Area, street, tower or landmark" required />
          </div>
          <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-1.5">
            <label htmlFor="departureDate" className={labelClass}>Date</label>
            <Input id="departureDate" name="departureDate" type="date" min={todayString()} value={filters.departureDate} onChange={handleChange} required />
          </div>
          <div className="flex min-w-0 flex-[0_1_150px] flex-col gap-1.5">
            <label htmlFor="seatsRequired" className={labelClass}>Passengers</label>
            <Input id="seatsRequired" name="seatsRequired" type="number" min="1" max="8" value={filters.seatsRequired} onChange={handleChange} required />
          </div>
          <Button type="submit" size="lg" disabled={loading} className="mt-[26px] h-12 flex-none"> {/* mt aligns the button with the input row, below the field labels */}
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                Searching
              </>
            ) : (
              'Search'
            )}
          </Button>
        </form>
      </div>

      {/* Results area */}
      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-12 sm:px-8">
        {!searched ? (
          // Before the first search: a gentle prompt instead of an empty page
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <SearchIcon className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mb-1 text-lg font-semibold text-slate-900">Where are you headed?</h2>
            <p className="max-w-sm text-[15px] text-slate-600">Enter your route and date above to see rides from drivers going your way.</p>
          </div>
        ) : (
          <>
            {/* Heading: the searched route and how many rides survive the filters */}
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h2 className="text-[26px] font-bold tracking-tight text-slate-900">
                {query ? `${query.origin} to ${query.destination}` : 'Search results'}
              </h2>
              {!loading && (
                <p className="text-[15px] text-slate-600">
                  {query?.date && `${formatDay(`${query.date}T00:00:00`)} · `}
                  {query?.geo && 'Within 5 km of your pickup · '}
                  {visibleRides.length} {visibleRides.length === 1 ? 'ride' : 'rides'} available
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-start gap-6">
              {/* Sidebar filters */}
              <aside aria-label="Filters" className="flex max-w-[300px] flex-[1_1_240px] flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-base font-semibold text-slate-900">Filters</h3>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 p-0 text-[13px] font-semibold text-slate-600">Sort by</legend>
                  <label className={optionClass}>
                    <input type="radio" name="sort" value="best" checked={refine.sort === 'best'} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    {query?.geo ? 'Nearest pickup' : 'Best match'}
                  </label>
                  <label className={optionClass}>
                    <input type="radio" name="sort" value="earliest" checked={refine.sort === 'earliest'} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Earliest departure
                  </label>
                  <label className={optionClass}>
                    <input type="radio" name="sort" value="cheapest" checked={refine.sort === 'cheapest'} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Lowest price
                  </label>
                </fieldset>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 p-0 text-[13px] font-semibold text-slate-600">Vehicle</legend>
                  <label className={optionClass}>
                    <input type="checkbox" name="car" checked={refine.car} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Car
                  </label>
                  <label className={optionClass}>
                    <input type="checkbox" name="bike" checked={refine.bike} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Bike
                  </label>
                </fieldset>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 p-0 text-[13px] font-semibold text-slate-600">Departure time</legend>
                  {TIME_BUCKETS.map((option) => (
                    <label key={option.key} className={optionClass}>
                      <input type="radio" name="time" value={option.key} checked={refine.time === option.key} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                      {option.label}
                    </label>
                  ))}
                </fieldset>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 p-0 text-[13px] font-semibold text-slate-600">Preferences</legend>
                  <label className={optionClass}>
                    <input type="checkbox" name="womenOnly" checked={refine.womenOnly} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Women only
                  </label>
                  <label className={optionClass}>
                    <input type="checkbox" name="noSmoking" checked={refine.noSmoking} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    No smoking
                  </label>
                  <label className={optionClass}>
                    <input type="checkbox" name="maxTwoInBack" checked={refine.maxTwoInBack} onChange={handleRefine} className="h-[18px] w-[18px] accent-indigo-600" />
                    Max 2 in the back
                  </label>
                </fieldset>
              </aside>

              {/* Ride list */}
              <section aria-label="Available rides" className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
                {loading ? (
                  // Three placeholder cards while the server answers
                  [0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />)
                ) : visibleRides.length > 0 ? (
                  visibleRides.map((ride) => <RideCard key={ride.id} ride={ride} seats={query?.seats} />)
                ) : (
                  // No rides, either from the server or because the filters hide them all
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                    <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                      <SearchX className="h-7 w-7" aria-hidden="true" />
                    </span>
                    <h3 className="mb-1 text-lg font-semibold text-slate-900">No rides match your search</h3>
                    <p className="max-w-sm text-[15px] text-slate-600">
                      {rides.length > 0 ? 'Try clearing a filter on the left.' : 'Try another date or nearby places.'}
                    </p>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default SearchRides; // Used by the /search route
