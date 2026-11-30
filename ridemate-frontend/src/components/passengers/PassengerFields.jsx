import React from 'react'; // React is needed to write JSX
import { Input } from '../ui/input'; // Shared text input
import { Select } from '../ui/select'; // Shared drop-down
import { GENDER_OPTIONS } from '../../lib/passengers'; // Gender choices

const labelClass = 'text-[13px] font-semibold text-slate-600'; // Small label above each field
const errorClass = 'text-[13px] font-medium text-red-700'; // Red message under a field

// Name, age and gender inputs for one passenger; used for new passengers and when editing a saved one
const PassengerFields = ({ idPrefix, value, onChange, errors = {} }) => (
  <div className="flex flex-wrap gap-3">
    {/* Name */}
    <div className="flex min-w-0 flex-[2_1_180px] flex-col gap-1.5">
      <label htmlFor={`${idPrefix}-name`} className={labelClass}>Full name</label>
      <Input
        id={`${idPrefix}-name`}
        value={value.name}
        onChange={(e) => onChange({ name: e.target.value })} // Send only the changed field up
        placeholder="e.g. Chinmay Kulkarni"
        maxLength={60}
        aria-invalid={!!errors.name}
        autoComplete="off" // Browser autofill would offer the account holder's name for every passenger
      />
      {errors.name && <span className={errorClass}>{errors.name}</span>}
    </div>

    {/* Age */}
    <div className="flex w-24 flex-col gap-1.5">
      <label htmlFor={`${idPrefix}-age`} className={labelClass}>Age</label>
      <Input
        id={`${idPrefix}-age`}
        type="number"
        inputMode="numeric"
        min="1"
        max="120"
        value={value.age}
        onChange={(e) => onChange({ age: e.target.value })}
        aria-invalid={!!errors.age}
        autoComplete="off"
      />
      {errors.age && <span className={errorClass}>{errors.age}</span>}
    </div>

    {/* Gender */}
    <div className="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5">
      <label htmlFor={`${idPrefix}-gender`} className={labelClass}>Gender</label>
      <Select
        id={`${idPrefix}-gender`}
        value={value.gender}
        onChange={(e) => onChange({ gender: e.target.value })}
        aria-invalid={!!errors.gender}
      >
        <option value="">Select</option>
        {GENDER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </Select>
      {errors.gender && <span className={errorClass}>{errors.gender}</span>}
    </div>
  </div>
);

export default PassengerFields; // Used by PassengerPicker
