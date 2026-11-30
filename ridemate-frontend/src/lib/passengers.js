// Shared rules and labels for passenger details (the same rules the backend enforces)

// Allowed genders: the value is what the backend stores, the label is what people read
export const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

// "FEMALE" -> "Female"; unknown values are shown as they are
export const genderLabel = (value) => GENDER_OPTIONS.find((g) => g.value === value)?.label || value || '';

// A blank passenger form
export const EMPTY_PASSENGER = { name: '', age: '', gender: '' };

// A name starts with a letter, then letters, spaces, dots, apostrophes and hyphens are allowed
const NAME_PATTERN = /^\p{L}[\p{L} .'’-]*$/u;

// Checks one passenger form and returns an object of error messages (empty object = valid)
export const validatePassenger = ({ name, age, gender }) => {
  const errors = {}; // Collects one message per bad field
  const cleanName = (name || '').trim().replace(/\s+/g, ' '); // Trim and collapse spaces like the backend does
  if (cleanName.length < 2 || cleanName.length > 60) errors.name = 'Enter a name of 2 to 60 characters';
  else if (!NAME_PATTERN.test(cleanName)) errors.name = 'Use letters, spaces, dots, apostrophes or hyphens only';
  const ageNumber = Number(age); // The age box gives text, so convert it
  if (age === '' || !Number.isInteger(ageNumber) || ageNumber < 1 || ageNumber > 120) errors.age = 'Age 1 to 120';
  if (!gender) errors.gender = 'Select a gender';
  return errors;
};

// Identity of a passenger: used to spot the same person added twice
export const passengerKey = ({ name, age, gender }) =>
  `${(name || '').trim().replace(/\s+/g, ' ').toLowerCase()}|${Number(age)}|${gender}`;
