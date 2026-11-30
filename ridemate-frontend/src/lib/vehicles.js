// Shared rules and labels for vehicles (the same rules the backend enforces)

// Vehicle types: the value is what the backend stores, maxSeats must match the backend VehicleType enum
export const VEHICLE_TYPES = [
  { value: 'CAR', label: 'Car', maxSeats: 8 },
  { value: 'BIKE', label: 'Bike', maxSeats: 1 },
];

// "CAR" -> "Car"; unknown values are shown as they are
export const vehicleTypeLabel = (value) => VEHICLE_TYPES.find((t) => t.value === value)?.label || value || '';

// Highest number of passenger seats a vehicle type can offer (bike 1, car 8)
export const maxSeatsFor = (value) => VEHICLE_TYPES.find((t) => t.value === value)?.maxSeats || 1;

// Colour names offered as suggestions while typing, and the paint used for the little dot next to a vehicle.
// Drivers can type any other colour; unknown names simply get a neutral grey dot.
const COLOR_PAINT = {
  white: '#FFFFFF', black: '#111827', silver: '#C0C4CC', grey: '#6B7280', gray: '#6B7280', red: '#DC2626',
  blue: '#2563EB', green: '#16A34A', yellow: '#FACC15', orange: '#EA580C', brown: '#92400E', maroon: '#7F1D1D',
  beige: '#E7D8B8', cream: '#F5EBD0', gold: '#CA8A04', pink: '#EC4899', purple: '#7C3AED', teal: '#0D9488',
};
export const COLOR_SUGGESTIONS = ['White', 'Black', 'Silver', 'Grey', 'Red', 'Blue', 'Green', 'Yellow', 'Orange', 'Brown', 'Maroon', 'Beige', 'Gold', 'Pink', 'Purple', 'Teal'];

// The dot paint for a colour name: tries the whole text ("maroon"), then its last word ("dark blue" -> "blue")
export const colorHex = (name) => {
  const text = (name || '').trim().toLowerCase(); // Compare in small letters
  const lastWord = text.split(/[\s-]+/).pop(); // "dark blue" -> "blue"
  return COLOR_PAINT[text] || COLOR_PAINT[lastWord] || '#E5E7EB'; // Neutral grey when unknown
};

// A blank vehicle form
export const EMPTY_VEHICLE = { vehicleType: 'CAR', model: '', number: '', color: '' };

// "mh-12 ab 1234" -> "MH12AB1234": upper case with spaces and hyphens removed
export const normalizePlate = (text) => (text || '').toUpperCase().replace(/[\s-]/g, '');

// "MH12AB1234" -> "MH 12 AB 1234" for easy reading; anything unusual is returned unchanged
export const formatPlate = (plate) => {
  const match = /^([A-Z]{2})([0-9]{1,2})([A-Z]{0,3})([0-9]{1,4})$/.exec(plate || ''); // Standard plate parts
  return match ? match.slice(1).filter(Boolean).join(' ') : plate || ''; // Join the non-empty parts with spaces
};

// Standard Indian plate (MH12AB1234) or Bharat series (22BH1234AA), like the backend
const PLATE = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/;
const BH_PLATE = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
// A model starts with a letter or digit, then letters, digits, spaces and a few symbols are allowed
const MODEL = /^[\p{L}0-9][\p{L}0-9 .+'-]*$/u;
// A colour is letters, spaces and hyphens, 3 to 20 characters (the same rule as the backend)
const COLOR = /^\p{L}[\p{L} -]{2,19}$/u;

// Checks one vehicle form and returns an object of error messages (empty object = valid)
export const validateVehicle = ({ vehicleType, model, number, color }) => {
  const errors = {}; // Collects one message per bad field
  if (!vehicleType) errors.vehicleType = 'Select a vehicle type';
  const cleanModel = (model || '').trim().replace(/\s+/g, ' '); // Trim and collapse spaces like the backend does
  if (cleanModel.length < 2 || cleanModel.length > 40) errors.model = 'Enter the model, 2 to 40 characters';
  else if (!MODEL.test(cleanModel)) errors.model = 'Use letters, digits, spaces and . + \' - only';
  const plate = normalizePlate(number); // Compare the cleaned number
  if (!PLATE.test(plate) && !BH_PLATE.test(plate)) errors.number = 'Enter a valid number, for example MH12AB1234';
  if (!COLOR.test((color || '').trim().replace(/\s+/g, ' '))) errors.color = 'Enter the colour, for example White or Dark blue';
  return errors;
};

// "White Honda City": colour and model in one phrase for lists and summaries
export const describeVehicle = ({ color, model }) => [color, model].filter(Boolean).join(' ');
