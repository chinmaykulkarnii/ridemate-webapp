import React, { useState } from 'react'; // useState holds the "edit a saved passenger" form
import { Pencil, Trash2 } from 'lucide-react'; // Edit and delete icons
import { useToast } from '../../context/ToastContext'; // Success / error pop-ups
import { passengerService } from '../../services/passengerService'; // Saved-passenger API calls
import { Button } from '../ui/button'; // Shared button
import { EMPTY_PASSENGER, genderLabel, validatePassenger } from '../../lib/passengers'; // Rules and labels
import PassengerFields from './PassengerFields'; // Name / age / gender inputs

const checkboxClass = 'h-[18px] w-[18px] shrink-0 accent-indigo-600'; // Same tick box look everywhere

// Chooses who travels: tick people from the saved list (edit or delete them there), and fill a form for each remaining seat
const PassengerPicker = ({
  seats, // How many seats are being booked
  saved, // The user's saved passengers
  picked, // Ids of the saved passengers ticked for this booking
  drafts, // Blank or partly filled forms for the seats not covered by ticked people
  draftErrors, // Error messages for those forms
  showErrors, // True after the user tried to submit, so errors are shown
  onTogglePicked, // Called with a saved passenger's id when ticked or unticked
  onDraftChange, // Called with (index, changes) when a form field changes
  onSavedUpdated, // Called with the updated passenger after an edit
  onSavedRemoved, // Called with the id after a delete
}) => {
  const toast = useToast(); // Pop-up messages
  const [editingId, setEditingId] = useState(null); // Id of the saved passenger being edited
  const [editValue, setEditValue] = useState(EMPTY_PASSENGER); // The edit form's current values
  const [editErrors, setEditErrors] = useState({}); // Field errors in the edit form
  const [editMessage, setEditMessage] = useState(''); // Server error shown under the edit form
  const [busyId, setBusyId] = useState(null); // Saved passenger currently being saved or deleted
  const allSeatsTaken = picked.length >= seats; // No more ticks allowed until a seat frees up

  // Opens the edit form filled with the passenger's current details
  const startEdit = (person) => {
    setEditingId(person.id); // Remember which row is being edited
    setEditValue({ name: person.name, age: String(person.age), gender: person.gender }); // Fill the form
    setEditErrors({}); // Clear old errors
    setEditMessage(''); // Clear old server message
  };

  // Validates and saves the edit form
  const saveEdit = async () => {
    const errors = validatePassenger(editValue); // Same rules as the backend
    setEditErrors(errors); // Show any problems
    if (Object.keys(errors).length > 0) return; // Stop when something is wrong
    setBusyId(editingId); // Lock the row while saving
    try {
      const updated = await passengerService.update(editingId, {
        name: editValue.name.trim(), // Cleaned name
        age: Number(editValue.age), // Age as a number
        gender: editValue.gender, // Chosen gender
      });
      onSavedUpdated(updated); // Tell the parent so the list refreshes
      setEditingId(null); // Close the edit form
      toast.success('Passenger updated'); // Confirm
    } catch (err) {
      setEditMessage(err.response?.data?.message || 'Could not update passenger'); // Show the server's reason
    } finally {
      setBusyId(null); // Unlock the row
    }
  };

  // Deletes a saved passenger after a confirmation
  const remove = async (person) => {
    if (!window.confirm(`Remove ${person.name} from your saved passengers?`)) return; // Stop if they change their mind
    setBusyId(person.id); // Lock the row while deleting
    try {
      await passengerService.remove(person.id); // DELETE /passengers/{id}
      onSavedRemoved(person.id); // Tell the parent so the list refreshes and the tick is cleared
      toast.info(`${person.name} removed`); // Confirm
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove passenger'); // Show the server's reason
    } finally {
      setBusyId(null); // Unlock the row
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* ---------- Saved passengers: tick who is travelling ---------- */}
      {saved.length > 0 && (
        <section aria-label="Saved passengers" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-[15px] font-semibold text-slate-900">Saved passengers</h3>
            <span className="text-[13px] text-slate-600">{picked.length} of {seats} seat{seats === 1 ? '' : 's'} assigned</span>
          </div>

          <ul className="flex flex-col gap-2">
            {saved.map((person) => {
              const isPicked = picked.includes(person.id); // Is this person ticked?
              const locked = busyId === person.id; // Row is mid-request

              // Edit mode: the row turns into a small form
              if (editingId === person.id) {
                return (
                  <li key={person.id} className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                    <PassengerFields
                      idPrefix={`edit-${person.id}`}
                      value={editValue}
                      onChange={(patch) => setEditValue({ ...editValue, ...patch })}
                      errors={editErrors}
                    />
                    {editMessage && <p role="alert" className="text-[13px] font-medium text-red-700">{editMessage}</p>}
                    <div className="flex gap-2">
                      <Button size="sm" disabled={locked} onClick={saveEdit}>Save</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                    </div>
                  </li>
                );
              }

              // Normal mode: tick box + details + edit / delete
              return (
                <li
                  key={person.id}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${isPicked ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'}`}
                >
                  <label
                    className={`flex min-w-0 flex-1 items-center gap-3 py-1 ${!isPicked && allSeatsTaken ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                    title={!isPicked && allSeatsTaken ? 'All seats are assigned. Add a seat or untick someone first.' : undefined}
                  >
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={isPicked}
                      disabled={(!isPicked && allSeatsTaken) || locked} // Cannot tick more people than seats
                      onChange={() => onTogglePicked(person.id)}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold text-slate-900">{person.name}</span>
                      <span className="block text-[13px] text-slate-600">{person.age} · {genderLabel(person.gender)}</span>
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Edit ${person.name}`}
                    disabled={locked}
                    onClick={() => startEdit(person)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                  >
                    <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${person.name}`}
                    disabled={locked}
                    onClick={() => remove(person)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ---------- One form for every seat that is not covered by a ticked person ---------- */}
      {drafts.length > 0 && (
        <section aria-label="New passengers" className="flex flex-col gap-3">
          <h3 className="text-[15px] font-semibold text-slate-900">
            {saved.length > 0 ? 'Add new passengers' : 'Passenger details'}
          </h3>
          {drafts.map((draft, index) => (
            <div key={index} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
              <span className="text-sm font-semibold text-slate-900">Passenger {picked.length + index + 1}</span>
              <PassengerFields
                idPrefix={`draft-${index}`}
                value={draft}
                onChange={(patch) => onDraftChange(index, patch)}
                errors={showErrors ? draftErrors[index] : {}}
              />
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={draft.save}
                  onChange={(e) => onDraftChange(index, { save: e.target.checked })}
                />
                Save for next time
              </label>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

export default PassengerPicker; // Used by BookingPanel
