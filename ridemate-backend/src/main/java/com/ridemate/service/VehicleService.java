package com.ridemate.service; // Same package as the other services

import com.ridemate.dto.request.VehicleRequest; // Incoming vehicle details
import com.ridemate.model.SavedVehicle; // Entity for the saved list
import com.ridemate.model.User; // The owner of the list
import com.ridemate.repository.SavedVehicleRepository; // Database access
import lombok.RequiredArgsConstructor; // Lombok writes the constructor for the final fields
import org.springframework.stereotype.Service; // Marks this class as a Spring service
import org.springframework.transaction.annotation.Transactional; // Runs a method in one database transaction
import java.time.LocalDateTime; // Used to stamp "last used"
import java.util.Comparator; // Sorts the saved list
import java.util.List; // List type
import java.util.Locale; // Makes upper-casing independent of the server language
import java.util.regex.Pattern; // Regular expressions for number and model

@Service // Spring creates one instance
@RequiredArgsConstructor // Injects the final fields below
public class VehicleService {

    private static final int MAX_SAVED = 10; // Upper limit of saved vehicles per driver
    // A colour is typed freely (e.g. "Maroon" or "Dark blue"): letters, spaces and hyphens, 3 to 20 characters
    private static final Pattern COLOR_PATTERN = Pattern.compile("^\\p{L}[\\p{L} -]{2,19}$");
    // Standard Indian plate: state letters, 1-2 digit district, 0-3 series letters, 1-4 digits (e.g. MH12AB1234)
    private static final Pattern PLATE_PATTERN = Pattern.compile("^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$");
    // Bharat (BH) series plate, e.g. 22BH1234AA
    private static final Pattern BH_PLATE_PATTERN = Pattern.compile("^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$");
    // A model starts with a letter or digit, then letters, digits, spaces and a few symbols are allowed
    private static final Pattern MODEL_PATTERN = Pattern.compile("^[\\p{L}0-9][\\p{L}0-9 .+'-]*$");

    private final SavedVehicleRepository savedVehicleRepository; // Saved-vehicle table
    private final UserService userService; // Loads the owner

    // Checks one vehicle's details and returns a cleaned copy; shared by saving and by posting a ride
    public static VehicleRequest validate(VehicleRequest request) {
        if (request == null || request.getVehicleType() == null) { // Type is required
            throw new RuntimeException("Select a vehicle type"); // Becomes HTTP 400
        }
        String model = request.getModel() == null ? "" : request.getModel().trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (model.length() < 2 || model.length() > 40) { // Length rule
            throw new RuntimeException("Vehicle model must be 2 to 40 characters"); // Becomes HTTP 400
        }
        if (!MODEL_PATTERN.matcher(model).matches()) { // Character rule
            throw new RuntimeException("Vehicle model can only contain letters, digits, spaces and . + ' -"); // Becomes HTTP 400
        }
        String number = request.getNumber() == null ? "" : request.getNumber().toUpperCase(Locale.ROOT).replaceAll("[\\s-]", ""); // "mh-12 ab 1234" -> "MH12AB1234"
        if (!PLATE_PATTERN.matcher(number).matches() && !BH_PLATE_PATTERN.matcher(number).matches()) { // Neither plate format
            throw new RuntimeException("Enter a valid vehicle number, for example MH12AB1234"); // Becomes HTTP 400
        }
        String typedColor = request.getColor() == null ? "" : request.getColor().trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (!COLOR_PATTERN.matcher(typedColor).matches()) { // Letters, spaces and hyphens only, 3 to 20 characters
            throw new RuntimeException("Enter the vehicle colour, for example White or Dark blue"); // Becomes HTTP 400
        }
        String color = titleCase(typedColor); // "dark BLUE" -> "Dark Blue"
        return new VehicleRequest(request.getVehicleType(), model, number, color); // Cleaned copy
    }

    // "dark BLUE" -> "Dark Blue": first letter of each word in capitals, the rest in small letters
    private static String titleCase(String text) {
        StringBuilder result = new StringBuilder(); // Collects the tidy text
        for (String word : text.split(" ")) { // Handle each word separately
            if (result.length() > 0) result.append(' '); // Space between words
            result.append(word.substring(0, 1).toUpperCase(Locale.ROOT)) // First letter up
                  .append(word.substring(1).toLowerCase(Locale.ROOT)); // Remaining letters down
        }
        return result.toString(); // Tidy colour name
    }

    // Every vehicle the driver has saved: the most recently used first, never-used ones by newest
    public List<SavedVehicle> list(Long ownerId) {
        return savedVehicleRepository.findByOwnerId(ownerId).stream()
                .sorted(Comparator.comparing(SavedVehicle::getLastUsedAt, Comparator.nullsLast(Comparator.reverseOrder())) // Used ones first, newest use first
                        .thenComparing(SavedVehicle::getId, Comparator.reverseOrder())) // Then newest saved first
                .toList(); // Collect into a list
    }

    // Saves a new vehicle for the driver
    @Transactional
    public SavedVehicle add(Long ownerId, VehicleRequest request) {
        VehicleRequest clean = validate(request); // Reject bad input first
        List<SavedVehicle> existing = savedVehicleRepository.findByOwnerId(ownerId); // The driver's current list
        if (existing.size() >= MAX_SAVED) { // Too many already
            throw new RuntimeException("You can save up to " + MAX_SAVED + " vehicles. Delete one to add another"); // Becomes HTTP 400
        }
        rejectDuplicate(existing, clean.getNumber(), null); // The same number twice is pointless
        return savedVehicleRepository.save(build(userService.getUserById(ownerId), clean)); // Insert the row
    }

    // Changes a saved vehicle (only the owner may do this); rides already posted keep their own copy
    @Transactional
    public SavedVehicle update(Long ownerId, Long vehicleId, VehicleRequest request) {
        SavedVehicle saved = findOwned(ownerId, vehicleId); // Loads it or fails
        VehicleRequest clean = validate(request); // Reject bad input first
        rejectDuplicate(savedVehicleRepository.findByOwnerId(ownerId), clean.getNumber(), vehicleId); // Another saved row must not use this number
        saved.setVehicleType(clean.getVehicleType()); // New type
        saved.setModel(clean.getModel()); // New model
        saved.setNumber(clean.getNumber()); // New number
        saved.setColor(clean.getColor()); // New colour
        return savedVehicleRepository.save(saved); // Persist the change
    }

    // Removes a saved vehicle (only the owner may do this); rides already posted keep their own copy
    @Transactional
    public void delete(Long ownerId, Long vehicleId) {
        savedVehicleRepository.delete(findOwned(ownerId, vehicleId)); // Loads it or fails, then deletes
    }

    // Called when a ride is posted: marks a saved vehicle as used, or saves a new one when asked.
    // It must never throw: it runs inside the ride's transaction, and an error here would cancel the ride.
    @Transactional
    public void rememberForRide(Long ownerId, VehicleRequest clean, Long savedVehicleId, boolean saveNew) {
        List<SavedVehicle> existing = savedVehicleRepository.findByOwnerId(ownerId); // The driver's current list
        SavedVehicle match = existing.stream() // The saved vehicle this ride used, if any
                .filter(v -> v.getId().equals(savedVehicleId) // Picked from the list...
                        || (saveNew && v.getNumber().equals(clean.getNumber()))) // ...or typed again with the same number
                .findFirst()
                .orElse(null);
        if (match != null) { // Known vehicle: just remember it was used
            match.setLastUsedAt(LocalDateTime.now()); // Stamp the use
            savedVehicleRepository.save(match); // Persist the stamp
        } else if (saveNew && existing.size() < MAX_SAVED) { // A new vehicle the driver wants to keep
            SavedVehicle created = build(userService.getUserById(ownerId), clean); // Build the row
            created.setLastUsedAt(LocalDateTime.now()); // It was just used
            savedVehicleRepository.save(created); // Insert it
        }
    }

    // Builds a new entity from cleaned details
    private SavedVehicle build(User owner, VehicleRequest clean) {
        return SavedVehicle.builder() // Create the row
                .owner(owner) // Belongs to this user
                .vehicleType(clean.getVehicleType()) // CAR or BIKE
                .model(clean.getModel()) // Cleaned model
                .number(clean.getNumber()) // Cleaned number
                .color(clean.getColor()) // Allowed colour
                .build(); // Done
    }

    // Loads a saved vehicle and makes sure it belongs to the caller; the same message is used for "missing" and "not yours"
    private SavedVehicle findOwned(Long ownerId, Long vehicleId) {
        SavedVehicle saved = savedVehicleRepository.findById(vehicleId) // Look it up
                .orElseThrow(() -> new RuntimeException("Vehicle not found")); // Becomes HTTP 400
        if (!saved.getOwner().getId().equals(ownerId)) { // Someone else's vehicle
            throw new RuntimeException("Vehicle not found"); // Do not reveal that it exists
        }
        return saved; // Safe to use
    }

    // Fails when another saved vehicle already has the same registration number
    private void rejectDuplicate(List<SavedVehicle> existing, String number, Long ignoreId) {
        for (SavedVehicle other : existing) { // Compare with each saved vehicle
            boolean sameRow = ignoreId != null && other.getId().equals(ignoreId); // The row being edited does not count
            if (!sameRow && other.getNumber().equals(number)) { // Same registration number
                throw new RuntimeException("A vehicle with number " + number + " is already saved"); // Becomes HTTP 400
            }
        }
    }
}
