import React, { useState } from 'react'; // useState holds the "edit a saved vehicle" form
import { Pencil, Plus, Trash2 } from 'lucide-react'; // Edit, add and delete icons
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { vehicleService } from '../../services/vehicleService'; // Saved-vehicle API calls
import { Button } from '../ui/button'; // Shared button
import { colorHex, describeVehicle, formatPlate, validateVehicle, vehicleTypeLabel } from '../../lib/vehicles'; // Rules and labels
import VehicleFields from './VehicleFields'; // Type / model / number / colour inputs

const checkboxClass = 'h-[18px] w-[18px] shrink-0 accent-indigo-600'; // Same tick box look everywhere
const NEW = 'new'; // selectedId value meaning "a vehicle that is not saved yet"

// Asks "which vehicle are you driving?": pick a saved one (edit or delete there) or enter a new one
const VehiclePicker = ({
  saved, // The driver's saved vehicles, most recently used first
  selectedId, // Id of the chosen saved vehicle, or 'new'
  onSelect, // Called with a saved id or 'new'
  draft, // Form values for a new vehicle
  onDraftChange, // Called with the changed fields of the new vehicle form
  draftErrors, // Error messages for the new vehicle form
  showErrors, // True after the driver tried to submit, so errors are shown
  saveDraft, // "Save for next time" tick for the new vehicle
  onSaveDraftChange, // Called with true / false
  onSavedUpdated, // Called with the updated vehicle after an edit
  onSavedRemoved, // Called with the id after a delete
}) => {
  const toast = useToast(); // Pop-up messages
  const [editingId, setEditingId] = useState(null); // Id of the saved vehicle being edited
  const [editValue, setEditValue] = useState(null); // The edit form's current values
  const [editErrors, setEditErrors] = useState({}); // Field errors in the edit form
  const [editMessage, setEditMessage] = useState(''); // Server error shown under the edit form
  const [busyId, setBusyId] = useState(null); // Saved vehicle currently being saved or deleted
  const hasSaved = saved.length > 0; // Is there a list to choose from?

  // Opens the edit form filled with the vehicle's current details
  const startEdit = (vehicle) => {
    setEditingId(vehicle.id); // Remember which row is being edited
    setEditValue({ vehicleType: vehicle.vehicleType, model: vehicle.model, number: vehicle.number, color: vehicle.color }); // Fill the form
    setEditErrors({}); // Clear old errors
    setEditMessage(''); // Clear old server message
  };

  // Validates and saves the edit form
  const saveEdit = async () => {
    const errors = validateVehicle(editValue); // Same rules as the backend
    setEditErrors(errors); // Show any problems
    if (Object.keys(errors).length > 0) return; // Stop when something is wrong
    setBusyId(editingId); // Lock the row while saving
    try {
      const updated = await vehicleService.update(editingId, editValue); // PUT /vehicles/{id}
      onSavedUpdated(updated); // Tell the parent so the list refreshes
      setEditingId(null); // Close the edit form
      toast.success('Vehicle updated'); // Confirm
    } catch (err) {
      setEditMessage(err.response?.data?.message || 'Could not update vehicle'); // Show the server's reason
    } finally {
      setBusyId(null); // Unlock the row
    }
  };

  // Deletes a saved vehicle after a confirmation
  const remove = async (vehicle) => {
    if (!window.confirm(`Remove ${describeVehicle(vehicle)} from your saved vehicles?`)) return; // Stop if they change their mind
    setBusyId(vehicle.id); // Lock the row while deleting
    try {
      await vehicleService.remove(vehicle.id); // DELETE /vehicles/{id}
      onSavedRemoved(vehicle.id); // Tell the parent so the list refreshes and the choice is fixed
      toast.info('Vehicle removed'); // Confirm
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove vehicle'); // Show the server's reason
    } finally {
      setBusyId(null); // Unlock the row
    }
  };

  // The form for a vehicle that is not saved yet, plus the "save for next time" tick
  const newVehicleForm = (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4">
      <VehicleFields idPrefix="new-vehicle" value={draft} onChange={onDraftChange} errors={showErrors ? draftErrors : {}} />
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className={checkboxClass} checked={saveDraft} onChange={(e) => onSaveDraftChange(e.target.checked)} />
        Save for next time
      </label>
    </div>
  );

  // No saved vehicles yet: go straight to the form
  if (!hasSaved) return newVehicleForm;

  return (
    <div role="radiogroup" aria-label="Vehicle" className="flex flex-col gap-2">
      {saved.map((vehicle) => {
        const isSelected = selectedId === vehicle.id; // Is this the chosen vehicle?
        const locked = busyId === vehicle.id; // Row is mid-request

        // Edit mode: the row turns into a small form
        if (editingId === vehicle.id) {
          return (
            <div key={vehicle.id} className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
              <VehicleFields idPrefix={`edit-vehicle-${vehicle.id}`} value={editValue} onChange={(patch) => setEditValue({ ...editValue, ...patch })} errors={editErrors} />
              {editMessage && <p role="alert" className="text-[13px] font-medium text-red-700">{editMessage}</p>}
              <div className="flex gap-2">
                <Button size="sm" disabled={locked} onClick={saveEdit}>Save</Button>
                <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
              </div>
            </div>
          );
        }

        // Normal mode: radio + details + edit / delete
        return (
          <div
            key={vehicle.id}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${isSelected ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'}`}
          >
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
              <input
                type="radio"
                name="vehicle"
                className="h-[18px] w-[18px] shrink-0 accent-indigo-600"
                checked={isSelected}
                disabled={locked}
                onChange={() => onSelect(vehicle.id)}
              />
              <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full border border-slate-300" style={{ background: colorHex(vehicle.color) }} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold text-slate-900">{describeVehicle(vehicle)}</span>
                <span className="block text-[13px] text-slate-600">{vehicleTypeLabel(vehicle.vehicleType)} · {formatPlate(vehicle.number)}</span>
              </span>
            </label>
            <button
              type="button"
              aria-label={`Edit ${describeVehicle(vehicle)}`}
              disabled={locked}
              onClick={() => startEdit(vehicle)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${describeVehicle(vehicle)}`}
              disabled={locked}
              onClick={() => remove(vehicle)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        );
      })}

      {/* Choose to drive something else */}
      <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 ${selectedId === NEW ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'}`}>
        <input
          type="radio"
          name="vehicle"
          className="h-[18px] w-[18px] shrink-0 accent-indigo-600"
          checked={selectedId === NEW}
          onChange={() => onSelect(NEW)}
        />
        <Plus className="h-5 w-5 shrink-0 text-slate-600" aria-hidden="true" />
        <span className="text-[15px] font-semibold text-slate-900">Use a different vehicle</span>
      </label>
      {selectedId === NEW && newVehicleForm}
    </div>
  );
};

export default VehiclePicker; // Used by CreateRide
