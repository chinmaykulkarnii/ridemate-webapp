import React from 'react'; // React is needed to write JSX
import { Input } from '../ui/input'; // Shared text input
import { Select } from '../ui/select'; // Shared drop-down
import { COLOR_SUGGESTIONS, VEHICLE_TYPES, colorHex, normalizePlate } from '../../lib/vehicles'; // Choices and helpers

const labelClass = 'text-[13px] font-semibold text-slate-600'; // Small label above each field
const errorClass = 'text-[13px] font-medium text-red-700'; // Red message under a field

// Type, model, number and colour inputs for one vehicle; used for a new vehicle and when editing a saved one
const VehicleFields = ({ idPrefix, value, onChange, errors = {} }) => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-wrap gap-3">
      {/* Vehicle type */}
      <div className="flex min-w-0 flex-[1_1_120px] flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-type`} className={labelClass}>Type</label>
        <Select
          id={`${idPrefix}-type`}
          value={value.vehicleType}
          onChange={(e) => onChange({ vehicleType: e.target.value })}
          aria-invalid={!!errors.vehicleType}
        >
          {VEHICLE_TYPES.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </Select>
        {errors.vehicleType && <span className={errorClass}>{errors.vehicleType}</span>}
      </div>

      {/* Model */}
      <div className="flex min-w-0 flex-[2_1_180px] flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-model`} className={labelClass}>Model</label>
        <Input
          id={`${idPrefix}-model`}
          value={value.model}
          onChange={(e) => onChange({ model: e.target.value })} // Send only the changed field up
          placeholder="e.g. Honda City"
          maxLength={40}
          aria-invalid={!!errors.model}
          autoComplete="off"
        />
        {errors.model && <span className={errorClass}>{errors.model}</span>}
      </div>

      {/* Registration number */}
      <div className="flex min-w-0 flex-[2_1_180px] flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-number`} className={labelClass}>Number plate</label>
        <Input
          id={`${idPrefix}-number`}
          value={value.number}
          onChange={(e) => onChange({ number: normalizePlate(e.target.value) })} // Always stored upper case without spaces
          placeholder="e.g. MH12AB1234"
          maxLength={12}
          className="uppercase placeholder:normal-case"
          aria-invalid={!!errors.number}
          autoComplete="off"
        />
        {errors.number && <span className={errorClass}>{errors.number}</span>}
      </div>
    </div>

    {/* Colour: typed freely; the suggestions only save typing for common colours */}
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={`${idPrefix}-color`} className={labelClass}>Colour</label>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border border-slate-300"
          style={{ background: colorHex(value.color) }} // Little dot previews the colour typed so far
        />
        <Input
          id={`${idPrefix}-color`}
          value={value.color}
          onChange={(e) => onChange({ color: e.target.value })}
          list={`${idPrefix}-color-options`} // Links the input to the suggestion list below
          placeholder="e.g. White, Maroon, Dark blue"
          maxLength={20}
          className="pl-11"
          aria-invalid={!!errors.color}
          autoComplete="off"
        />
        <datalist id={`${idPrefix}-color-options`}>
          {COLOR_SUGGESTIONS.map((name) => <option key={name} value={name} />)}
        </datalist>
      </div>
      {errors.color && <span className={errorClass}>{errors.color}</span>}
    </div>
  </div>
);

export default VehicleFields; // Used by VehiclePicker
