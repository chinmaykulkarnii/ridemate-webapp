import React, { Suspense, lazy, useEffect, useRef, useState } from 'react'; // Core React hooks plus lazy loading
import { Check, Loader2, LocateFixed, Map as MapIcon, MapPin } from 'lucide-react'; // Icons (Map renamed so it does not hide JavaScript's own Map)
import { placeService } from '../../services/placeService'; // Calls our backend /api/places
import { Input } from '../ui/input'; // Shared text input

const MapPinPicker = lazy(() => import('./MapPinPicker')); // The map code is downloaded only when someone opens the map

const MIN_CHARS = 3; // Do not search for one or two letters
const DEBOUNCE_MS = 350; // Wait until the user pauses typing, so we do not fire a request per keystroke
const MAX_LABEL = 100; // The server accepts place names up to 100 characters

// Shortens a long address so the backend's 100-character limit is never hit
const clip = (label) => (label.length > MAX_LABEL ? `${label.slice(0, MAX_LABEL - 3)}...` : label);

// Label used when reverse lookup is unavailable but we still know the exact point
const pointLabel = (lat, lng) => `Pinned location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;

const actionClass = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/40 disabled:cursor-not-allowed disabled:opacity-50'; // Look of the two small action buttons

// Uber-style place box with three ways to choose: type and pick a suggestion, use my location, or set on the map.
// value    = { text, lat, lng }  (lat/lng are null until a real spot is chosen)
// onChange = receives the same shape
const LocationPicker = ({ id, value, onChange, placeholder = 'Area, street, tower or landmark', required = false, invalid = false, unpinnedHint = '' }) => {
  const { text = '', lat = null, lng = null } = value || {}; // Safe defaults when no value is passed
  const [suggestions, setSuggestions] = useState([]); // Dropdown items
  const [open, setOpen] = useState(false); // Is the dropdown visible?
  const [activeIndex, setActiveIndex] = useState(-1); // Highlighted suggestion (keyboard / mouse)
  const [searching, setSearching] = useState(false); // Waiting for suggestions
  const [working, setWorking] = useState(false); // Waiting for GPS or an address lookup
  const [mapOpen, setMapOpen] = useState(false); // Is the map panel visible?
  const [message, setMessage] = useState(''); // Friendly explanation when something does not work
  const rootRef = useRef(null); // The whole component, used to detect clicks outside
  const timerRef = useRef(null); // The pending debounce timer
  const requestRef = useRef(null); // AbortController of the request in flight
  const editRef = useRef(0); // Counts edits, so a slow answer never overwrites newer typing
  const listId = `${id}-suggestions`; // Links the input to its dropdown for screen readers

  // Close the dropdown when the user clicks anywhere else
  useEffect(() => {
    const onDocumentMouseDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false); // Click landed outside this component
    };
    document.addEventListener('mousedown', onDocumentMouseDown);
    return () => document.removeEventListener('mousedown', onDocumentMouseDown); // Clean up when the component goes away
  }, []);

  // Cancel timers and requests when the component goes away
  useEffect(() => () => {
    clearTimeout(timerRef.current);
    if (requestRef.current) requestRef.current.abort();
  }, []);

  // Runs after the user stops typing: asks the backend for suggestions
  const scheduleSearch = (query) => {
    clearTimeout(timerRef.current); // Forget the previous pending search
    if (requestRef.current) requestRef.current.abort(); // Cancel the previous request
    const q = query.trim();
    if (q.length < MIN_CHARS) { // Too short: hide everything
      setSuggestions([]);
      setOpen(false);
      setSearching(false);
      return;
    }
    setSearching(true); // Show the spinner right away
    timerRef.current = setTimeout(async () => {
      const controller = new AbortController(); // Lets us cancel this request if the user keeps typing
      requestRef.current = controller;
      try {
        const results = await placeService.autocomplete(q, controller.signal); // Ask the backend
        setSuggestions(results); // Fill the dropdown
        setActiveIndex(-1); // Nothing highlighted yet
        setOpen(results.length > 0); // Hide the box when nothing matched
      } catch (error) {
        if (error?.code === 'ERR_CANCELED') return; // We cancelled it ourselves: not an error
        setSuggestions([]);
        setOpen(false);
        setMessage(error.response?.data?.message || 'Place search is unavailable right now. You can still type a place, use your location or set it on the map.');
      } finally {
        if (requestRef.current === controller) setSearching(false); // Only the newest request controls the spinner
      }
    }, DEBOUNCE_MS);
  };

  // The user typed: the old coordinates no longer match the text, so drop them
  const handleType = (event) => {
    const next = event.target.value;
    editRef.current += 1; // This is a newer edit than any lookup in flight
    setMessage('');
    onChange({ text: next, lat: null, lng: null });
    scheduleSearch(next);
  };

  // Address for a point; never throws, falls back to showing the raw point
  const describePoint = async (pointLat, pointLng) => {
    try {
      const place = await placeService.reverse(pointLat, pointLng); // Ask the backend what is there
      return clip(place.address || place.name || pointLabel(pointLat, pointLng));
    } catch (error) {
      return pointLabel(pointLat, pointLng); // The exact point still works for distance search
    }
  };

  // Option 1: the user picked a suggestion
  const choose = async (suggestion) => {
    setOpen(false);
    setSuggestions([]);
    setMessage('');
    const label = clip(suggestion.address || suggestion.name || '');
    editRef.current += 1;
    const edit = editRef.current; // Remember which edit this lookup belongs to
    if (suggestion.lat != null && suggestion.lng != null) { // The suggestion already carries its coordinates
      onChange({ text: label, lat: suggestion.lat, lng: suggestion.lng });
      return;
    }
    onChange({ text: label, lat: null, lng: null }); // Show the text immediately
    setWorking(true);
    try {
      const place = await placeService.details(suggestion.placeId); // Fetch the exact position
      if (edit === editRef.current) onChange({ text: label, lat: place.lat, lng: place.lng }); // Ignore if the user already moved on
    } catch (error) {
      if (edit === editRef.current) setMessage("Could not find that place's exact position. Try another suggestion or drop a pin on the map.");
    } finally {
      setWorking(false);
    }
  };

  // Option 2: use the device's GPS
  const locateMe = () => {
    if (!navigator.geolocation) { // Very old browsers
      setMessage('Your browser cannot share its location. Search or use the map instead.');
      return;
    }
    setMessage('');
    setOpen(false);
    setWorking(true);
    editRef.current += 1;
    const edit = editRef.current;
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords; // The exact GPS fix
        const label = await describePoint(latitude, longitude); // Turn it into an address when possible
        if (edit === editRef.current) onChange({ text: label, lat: latitude, lng: longitude }); // Skip if the user typed meanwhile
        setWorking(false);
      },
      (error) => {
        setWorking(false);
        setMessage(error.code === 1
          ? 'Location access is blocked. Allow it in your browser settings, or search instead.'
          : 'Could not find your location. Try searching or use the map instead.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 } // Accurate fix, give up after 10 seconds
    );
  };

  // Option 3: the user confirmed a spot on the map
  const pinChosen = async (point) => {
    setMapOpen(false);
    setMessage('');
    setWorking(true);
    editRef.current += 1;
    const edit = editRef.current;
    const label = await describePoint(point.lat, point.lng); // Name the spot when possible
    if (edit === editRef.current) onChange({ text: label, lat: point.lat, lng: point.lng });
    setWorking(false);
  };

  // Keyboard support for the dropdown
  const handleKeyDown = (event) => {
    if (!open || suggestions.length === 0) {
      if (event.key === 'Escape') setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length); // Move down, wrapping to the top
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1)); // Move up, wrapping to the bottom
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault(); // Do not submit the form: this Enter means "pick it"
      choose(suggestions[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const pinned = lat != null && lng != null; // True once a real spot is chosen

  return (
    <div ref={rootRef} className="flex flex-col gap-2">
      <div className="relative">
        <MapPin className={`pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 ${pinned ? 'text-indigo-600' : 'text-slate-400'}`} aria-hidden="true" />
        <Input
          id={id}
          role="combobox" // Screen readers announce a search box with suggestions
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
          aria-invalid={invalid || undefined}
          value={text}
          onChange={handleType}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (suggestions.length > 0) setOpen(true); }} // Reopen the previous suggestions
          placeholder={placeholder}
          required={required}
          maxLength={MAX_LABEL}
          autoComplete="off" // Stop the browser's own autofill from covering our dropdown
          className="pl-10 pr-10"
        />
        {(searching || working) && (
          <Loader2 className="absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-slate-400" aria-hidden="true" />
        )}
        {open && suggestions.length > 0 && (
          <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {suggestions.map((suggestion, index) => (
              <li
                key={suggestion.placeId || index}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => { event.preventDefault(); choose(suggestion); }} // mousedown, so the input does not lose focus first
                onMouseEnter={() => setActiveIndex(index)}
                className={`cursor-pointer px-3.5 py-2.5 ${index === activeIndex ? 'bg-indigo-50' : ''}`}
              >
                <span className="block text-[15px] font-medium text-slate-900">{suggestion.name}</span>
                {suggestion.address && suggestion.address !== suggestion.name && (
                  <span className="block truncate text-[13px] text-slate-600">{suggestion.address}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={locateMe} disabled={working} className={actionClass}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          Use my location
        </button>
        <button type="button" onClick={() => setMapOpen((isOpen) => !isOpen)} aria-expanded={mapOpen} className={actionClass}>
          <MapIcon className="h-4 w-4" aria-hidden="true" />
          {mapOpen ? 'Hide map' : 'Set on map'}
        </button>
      </div>

      {message && <span role="status" className="text-[13px] font-medium text-amber-700">{message}</span>}
      {!message && pinned && (
        <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700">
          <Check className="h-4 w-4" aria-hidden="true" />
          Exact spot saved
        </span>
      )}
      {!message && !pinned && text.trim() && unpinnedHint && !searching && !working && (
        <span className="text-[13px] text-slate-600">{unpinnedHint}</span>
      )}

      {mapOpen && (
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-slate-100" />}>
          <MapPinPicker initial={pinned ? { lat, lng } : null} onConfirm={pinChosen} onCancel={() => setMapOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};

export default LocationPicker; // Used by Post a ride and Search rides
