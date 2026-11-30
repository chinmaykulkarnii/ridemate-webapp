import React from 'react'; // React is needed to write JSX
import { genderLabel } from '../../lib/passengers'; // "FEMALE" -> "Female"

// One line per traveller: "Pia Passenger · 24 · Female". Older bookings have no list, so nothing is shown.
const PassengerSummary = ({ passengers, className = '' }) => {
  if (!passengers || passengers.length === 0) return null; // Nothing to show

  return (
    <ul aria-label="Travelling passengers" className={`flex flex-col gap-1 text-[13px] text-slate-600 ${className}`}>
      {passengers.map((p, index) => (
        <li key={`${p.name}-${index}`}>
          <span className="font-medium text-slate-800">{p.name}</span>
          {` · ${p.age} · ${genderLabel(p.gender)}`}
        </li>
      ))}
    </ul>
  );
};

export default PassengerSummary; // Used by request panel, bookings and confirmed list
