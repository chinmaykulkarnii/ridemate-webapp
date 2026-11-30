// Shared rules for the profile form (the same rules the backend enforces)

export const ABOUT_MAX = 200; // Longest "about me" text

// A name or place starts with a letter, then letters, spaces, dots, apostrophes and hyphens are allowed
const NAME_PATTERN = /^\p{L}[\p{L} .'’-]*$/u;

// "+91 98765-43210" -> "9876543210": drops spaces, hyphens, the +91 prefix and a leading 0
export const normalizePhone = (text) => {
  let digits = (text || '').replace(/[\s-]/g, ''); // Remove spaces and hyphens
  if (digits.startsWith('+91')) digits = digits.slice(3); // Country code
  else if (digits.startsWith('0')) digits = digits.slice(1); // Trunk prefix
  return digits;
};

// Turns what the backend sent into the values shown in the edit form
export const profileToForm = (profile) => ({
  firstName: profile?.firstName || '',
  lastName: profile?.lastName || '',
  phoneNumber: profile?.phoneNumber || '',
  city: profile?.city || '',
  about: profile?.about || '',
  gender: profile?.gender || '',
});

// Checks the edit form and returns an object of error messages (empty object = valid)
export const validateProfile = ({ firstName, lastName, phoneNumber, city, about }) => {
  const errors = {}; // Collects one message per bad field
  const first = (firstName || '').trim().replace(/\s+/g, ' ');
  if (first.length < 1 || first.length > 40 || !NAME_PATTERN.test(first)) errors.firstName = 'Enter your first name (letters only)';
  const last = (lastName || '').trim().replace(/\s+/g, ' ');
  if (last.length < 1 || last.length > 40 || !NAME_PATTERN.test(last)) errors.lastName = 'Enter your last name (letters only)';
  if ((phoneNumber || '').trim() && !/^[6-9][0-9]{9}$/.test(normalizePhone(phoneNumber))) {
    errors.phoneNumber = 'Enter a 10-digit mobile number, for example 9876543210';
  }
  const place = (city || '').trim().replace(/\s+/g, ' ');
  if (place && (place.length < 2 || place.length > 60 || !NAME_PATTERN.test(place))) errors.city = 'Enter a city name (letters only)';
  if ((about || '').trim().length > ABOUT_MAX) errors.about = `Keep it within ${ABOUT_MAX} characters`;
  return errors;
};

// Turns the edit form into the body the backend expects (empty optional fields become empty strings / null)
export const formToPayload = (form) => ({
  firstName: form.firstName.trim().replace(/\s+/g, ' '),
  lastName: form.lastName.trim().replace(/\s+/g, ' '),
  phoneNumber: (form.phoneNumber || '').trim() ? normalizePhone(form.phoneNumber) : '',
  city: (form.city || '').trim().replace(/\s+/g, ' '),
  about: (form.about || '').trim(),
  gender: form.gender || null,
});
