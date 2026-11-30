import React, { useEffect, useState } from 'react'; // Core React hooks
import { BadgeCheck, Loader2, Mail, MapPin, Pencil, Phone, UserRound } from 'lucide-react'; // Icons
import { useAuth } from '../../context/AuthContext'; // Logged-in user (and a way to refresh the stored name)
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { authService } from '../../services/authService'; // Loads and saves the profile
import { Avatar } from '../ui/avatar'; // Initials circle
import { Badge } from '../ui/badge'; // Pill-shaped label
import { Button } from '../ui/button'; // Shared button
import { Input } from '../ui/input'; // Shared text input
import { Select } from '../ui/select'; // Shared drop-down
import { Rating } from '../ui/rating'; // Star + score
import { fullName } from '../../lib/format'; // "Pia Passenger"
import { GENDER_OPTIONS, genderLabel } from '../../lib/passengers'; // Gender choices and labels
import { ABOUT_MAX, formToPayload, profileToForm, validateProfile } from '../../lib/profile'; // Form rules

const labelClass = 'text-[13px] font-semibold text-slate-600'; // Small label above each field
const errorClass = 'text-[13px] font-medium text-red-700'; // Red message under a field

// A white rounded card with an optional heading
const Card = ({ title, children }) => (
  <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    {title && <h2 className="text-lg font-semibold text-slate-900">{title}</h2>}
    {children}
  </section>
);

// One big number with a caption (rating, reviews, member since)
const Stat = ({ label, children }) => (
  <div className="flex flex-1 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <span className="text-[13px] font-semibold text-slate-500">{label}</span>
    <span className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{children}</span>
  </div>
);

// One row of "icon, label, value" in the details card
const DetailRow = ({ icon: Icon, label, value, emptyText }) => (
  <div className="flex items-start gap-3">
    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
    <div className="min-w-0">
      <dt className="text-[13px] font-semibold text-slate-500">{label}</dt>
      <dd className={`break-words text-[15px] ${value ? 'font-medium text-slate-900' : 'text-slate-500'}`}>{value || emptyText}</dd>
    </div>
  </div>
);

// A label, its input and an optional error message
const Field = ({ id, label, error, className = '', children }) => (
  <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
    <label htmlFor={id} className={labelClass}>{label}</label>
    {children}
    {error && <span className={errorClass}>{error}</span>}
  </div>
);

// "My profile": who you are to other people, plus the details you can change
const Profile = () => {
  const { updateUser } = useAuth(); // Refreshes the name kept in the session after an edit
  const toast = useToast(); // Pop-up messages
  const [profile, setProfile] = useState(null); // Full profile from the server
  const [loading, setLoading] = useState(true); // True until the first load finishes
  const [editing, setEditing] = useState(false); // View mode or edit mode
  const [form, setForm] = useState(profileToForm(null)); // Values in the edit form
  const [showErrors, setShowErrors] = useState(false); // Errors appear only after the first save attempt
  const [saving, setSaving] = useState(false); // True while saving
  const [serverError, setServerError] = useState(''); // Reason the server gave when saving failed

  // Load the full profile once (the login session only keeps a few fields)
  useEffect(() => {
    let cancelled = false; // Stops updates if the page was left meanwhile
    authService.getCurrentUser()
      .then((data) => { if (!cancelled) setProfile(data); })
      .catch((error) => {
        console.error('Failed to load profile:', error); // Keep a trace for debugging
        if (!cancelled) toast.error('Could not load your profile'); // Tell the user
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors = validateProfile(form); // Problems in the edit form right now
  const shown = (message) => (showErrors ? message : undefined); // Show an error only after a save attempt
  const setField = (name, value) => setForm((previous) => ({ ...previous, [name]: value })); // Updates one field

  const startEdit = () => {
    setForm(profileToForm(profile)); // Start from the saved values
    setShowErrors(false); // Hide old errors
    setServerError(''); // Hide old server message
    setEditing(true); // Switch to the form
  };

  // Validates and saves the profile
  const handleSave = async (e) => {
    e.preventDefault(); // Stop the browser from reloading the page
    setServerError(''); // Clear an old message
    if (Object.keys(errors).length > 0) {
      setShowErrors(true); // Reveal the error messages
      return;
    }
    setSaving(true); // Lock the button
    try {
      const updated = await authService.updateProfile(profile.id, formToPayload(form)); // PUT /users/{id}
      setProfile(updated); // Show the saved values
      updateUser({ firstName: updated.firstName, lastName: updated.lastName }); // Keep the session in step
      setEditing(false); // Back to view mode
      toast.success('Profile updated'); // Confirm
    } catch (err) {
      setServerError(err.response?.data?.message || 'Could not update your profile'); // Keep the reason on screen
    } finally {
      setSaving(false); // Unlock the button
    }
  };

  const page = 'rm-ui mx-auto w-full max-w-[760px] px-4 pb-16 pt-8 sm:px-8'; // Shared page wrapper classes

  if (loading) {
    return (
      <div className={page}>
        <div role="status" aria-label="Loading profile" className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className={page}>
        <Card title="Profile unavailable">
          <p className="text-[15px] text-slate-600">We could not load your profile. Please refresh the page.</p>
        </Card>
      </div>
    );
  }

  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) // "Nov 2026"
    : '';
  const rated = profile.totalRatings > 0; // Has anyone rated this user yet?

  return (
    <div className={page}>
      <h1 className="mb-5 text-3xl font-bold leading-tight tracking-tight text-slate-900">My profile</h1>

      <div className="flex flex-col gap-5">
        {/* ---------- Identity ---------- */}
        <section className="flex flex-wrap items-center justify-between gap-x-4 gap-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar person={profile} size="lg" className="h-16 w-16 text-lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-xl font-bold tracking-tight text-slate-900">{fullName(profile)}</span>
                {profile.isIdVerified && <Badge variant="success"><BadgeCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />ID verified</Badge>}
              </div>
              <Rating average={profile.averageRating} count={profile.totalRatings} emptyLabel="No ratings yet" />
              {profile.city && (
                <div className="mt-0.5 flex items-center gap-1 text-sm text-slate-600">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  {profile.city}
                </div>
              )}
            </div>
          </div>
          {!editing && (
            <Button variant="outline" onClick={startEdit}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit profile
            </Button>
          )}
        </section>

        {/* ---------- Numbers ---------- */}
        <div className="flex flex-wrap gap-3 sm:flex-nowrap">
          <Stat label="Average rating">{rated ? profile.averageRating.toFixed(1) : '—'}</Stat>
          <Stat label="Reviews">{profile.totalRatings || 0}</Stat>
          <Stat label="Member since">{memberSince || '—'}</Stat>
        </div>

        {editing ? (
          /* ---------- Edit form ---------- */
          <form onSubmit={handleSave} noValidate aria-label="Edit profile">
            <Card title="Edit your details">
              <div className="flex flex-wrap gap-3">
                <Field id="profile-first" label="First name" error={shown(errors.firstName)} className="flex-[1_1_220px]">
                  <Input id="profile-first" value={form.firstName} onChange={(e) => setField('firstName', e.target.value)} maxLength={40} aria-invalid={!!shown(errors.firstName)} autoComplete="given-name" />
                </Field>
                <Field id="profile-last" label="Last name" error={shown(errors.lastName)} className="flex-[1_1_220px]">
                  <Input id="profile-last" value={form.lastName} onChange={(e) => setField('lastName', e.target.value)} maxLength={40} aria-invalid={!!shown(errors.lastName)} autoComplete="family-name" />
                </Field>
              </div>
              <div className="flex flex-wrap gap-3">
                <Field id="profile-phone" label="Phone number" error={shown(errors.phoneNumber)} className="flex-[1_1_220px]">
                  <Input id="profile-phone" type="tel" inputMode="tel" value={form.phoneNumber} onChange={(e) => setField('phoneNumber', e.target.value)} placeholder="e.g. 9876543210" maxLength={16} aria-invalid={!!shown(errors.phoneNumber)} autoComplete="tel" />
                </Field>
                <Field id="profile-city" label="City" error={shown(errors.city)} className="flex-[1_1_220px]">
                  <Input id="profile-city" value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="e.g. Thane" maxLength={60} aria-invalid={!!shown(errors.city)} autoComplete="address-level2" />
                </Field>
              </div>
              <Field id="profile-gender" label="Gender">
                <Select id="profile-gender" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                  <option value="">Not specified</option>
                  {GENDER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              </Field>
              <Field id="profile-about" label="About you" error={shown(errors.about)}>
                <textarea
                  id="profile-about"
                  rows={4}
                  value={form.about}
                  onChange={(e) => setField('about', e.target.value)}
                  placeholder="Tell fellow travellers a little about yourself"
                  className="w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/30"
                />
                <span className="self-end text-[13px] text-slate-500">{form.about.length}/{ABOUT_MAX}</span>
              </Field>
              <p className="text-[13px] text-slate-600">Your email ({profile.email}) cannot be changed here.</p>
              {serverError && <p role="alert" className="text-[15px] font-medium text-red-700">{serverError}</p>}
              <div className="flex gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? (<><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />Saving</>) : 'Save changes'}
                </Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </Card>
          </form>
        ) : (
          /* ---------- View mode ---------- */
          <>
            <Card title="About">
              {profile.about ? (
                <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{profile.about}</p>
              ) : (
                <p className="text-[15px] text-slate-500">Add a few words about yourself so fellow travellers know who they are riding with.</p>
              )}
            </Card>
            <Card title="Your details">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <DetailRow icon={Mail} label="Email" value={profile.email} />
                <DetailRow icon={Phone} label="Phone" value={profile.phoneNumber} emptyText="Not added yet" />
                <DetailRow icon={MapPin} label="City" value={profile.city} emptyText="Not added yet" />
                <DetailRow icon={UserRound} label="Gender" value={genderLabel(profile.gender)} emptyText="Not specified" />
              </dl>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};

export default Profile; // Used by the /profile route
