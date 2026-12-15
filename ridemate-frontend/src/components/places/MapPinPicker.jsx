import React, { useState } from 'react'; // useState holds the dropped pin
import L from 'leaflet'; // Map engine (already installed in package.json)
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'; // React wrappers around Leaflet
import 'leaflet/dist/leaflet.css'; // Map styles (tiles, zoom buttons)
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'; // Pin image for sharp screens
import markerIcon from 'leaflet/dist/images/marker-icon.png'; // Pin image
import markerShadow from 'leaflet/dist/images/marker-shadow.png'; // Pin shadow
import { Button } from '../ui/button'; // Shared button

// Leaflet looks for its pin images by a path that bundlers break, so we hand it the imported files explicitly
const pinIcon = L.icon({
  iconUrl: markerIcon, // Normal pin
  iconRetinaUrl: markerIcon2x, // High-density pin
  shadowUrl: markerShadow, // Soft shadow under the pin
  iconSize: [25, 41], // Pin size in pixels
  iconAnchor: [12, 41], // The pin's tip (bottom middle) marks the exact spot
  shadowSize: [41, 41], // Shadow size
});

const DEFAULT_CENTER = [19.076, 72.8777]; // Where the map opens when nothing is chosen yet (Mumbai)

// Invisible helper inside the map: reports every click so the parent can drop a pin there
const ClickToPin = ({ onPin }) => {
  useMapEvents({ click: (event) => onPin({ lat: event.latlng.lat, lng: event.latlng.lng }) }); // Click -> new pin position
  return null; // It draws nothing
};

// A small map where the user taps to drop (or drags) a pin, then confirms the spot
const MapPinPicker = ({ initial, onConfirm, onCancel }) => {
  const [pin, setPin] = useState(initial); // {lat, lng} or null
  const center = initial ? [initial.lat, initial.lng] : DEFAULT_CENTER; // Start where the current choice is

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-[13px] text-slate-600">Tap the map to drop a pin, then drag it to fine-tune.</p>
      <div className="h-72 overflow-hidden rounded-lg border border-slate-200">
        <MapContainer center={center} zoom={initial ? 16 : 12} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" // Free OpenStreetMap tiles: fine for development and demos
          />
          <ClickToPin onPin={setPin} />
          {pin && (
            <Marker
              position={[pin.lat, pin.lng]} // Where the pin stands
              icon={pinIcon}
              draggable // The user can nudge it
              eventHandlers={{
                dragend: (event) => { // After a drag, remember the new position
                  const moved = event.target.getLatLng();
                  setPin({ lat: moved.lat, lng: moved.lng });
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="button" disabled={!pin} onClick={() => onConfirm(pin)}>Use this spot</Button>
      </div>
    </div>
  );
};

export default MapPinPicker; // Loaded lazily by LocationPicker so Leaflet stays out of the main bundle
