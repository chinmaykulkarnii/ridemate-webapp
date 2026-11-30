package com.ridemate.service; // Same package as the other services

import com.ridemate.dto.request.PassengerRequest; // Incoming traveller details
import com.ridemate.model.PassengerInfo; // Validated traveller details
import com.ridemate.model.SavedPassenger; // Entity for the saved list
import com.ridemate.model.User; // The owner of the list
import com.ridemate.repository.SavedPassengerRepository; // Database access
import lombok.RequiredArgsConstructor; // Lombok writes the constructor for the final fields
import org.springframework.stereotype.Service; // Marks this class as a Spring service
import org.springframework.transaction.annotation.Transactional; // Runs a method in one database transaction
import java.util.List; // List type
import java.util.regex.Pattern; // Regular expression for names

@Service // Spring creates one instance
@RequiredArgsConstructor // Injects the final fields below
public class PassengerService {

    private static final int MAX_SAVED = 20; // Upper limit of saved passengers per user, to keep the list sane
    private static final int MIN_AGE = 1; // Youngest allowed age
    private static final int MAX_AGE = 120; // Oldest allowed age
    // A name starts with a letter and may then contain letters, spaces, dots, apostrophes and hyphens
    private static final Pattern NAME_PATTERN = Pattern.compile("^\\p{L}[\\p{L} .'’-]*$");

    private final SavedPassengerRepository savedPassengerRepository; // Saved-passenger table
    private final UserService userService; // Loads the owner

    // Checks one traveller's details and returns a cleaned copy; shared by saving and by booking
    public static PassengerInfo validate(PassengerRequest request) {
        if (request == null) { // Nothing was sent
            throw new RuntimeException("Passenger details are missing"); // Becomes HTTP 400
        }
        String name = request.getName() == null ? "" : request.getName().trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (name.length() < 2 || name.length() > 60) { // Length rule
            throw new RuntimeException("Passenger name must be 2 to 60 characters"); // Becomes HTTP 400
        }
        if (!NAME_PATTERN.matcher(name).matches()) { // Character rule
            throw new RuntimeException("Passenger name can only contain letters, spaces, dots, apostrophes and hyphens"); // Becomes HTTP 400
        }
        Integer age = request.getAge(); // Age as sent
        if (age == null || age < MIN_AGE || age > MAX_AGE) { // Range rule
            throw new RuntimeException("Age of " + name + " must be between " + MIN_AGE + " and " + MAX_AGE); // Becomes HTTP 400
        }
        if (request.getGender() == null) { // Gender is required
            throw new RuntimeException("Select a gender for " + name); // Becomes HTTP 400
        }
        return PassengerInfo.builder() // Build the cleaned copy
                .name(name) // Trimmed name
                .age(age) // Valid age
                .gender(request.getGender()) // Valid gender
                .build(); // Done
    }

    // Every passenger the user has saved, oldest first
    public List<SavedPassenger> list(Long ownerId) {
        return savedPassengerRepository.findByOwnerIdOrderByIdAsc(ownerId); // Query by owner
    }

    // Saves a new passenger for the user
    @Transactional
    public SavedPassenger add(Long ownerId, PassengerRequest request) {
        PassengerInfo info = validate(request); // Reject bad input first
        List<SavedPassenger> existing = list(ownerId); // The user's current list
        if (existing.size() >= MAX_SAVED) { // Too many already
            throw new RuntimeException("You can save up to " + MAX_SAVED + " passengers. Delete one to add another"); // Becomes HTTP 400
        }
        rejectDuplicate(existing, info, null); // Same person twice is pointless
        User owner = userService.getUserById(ownerId); // Load the owner entity
        return savedPassengerRepository.save(SavedPassenger.builder() // Insert the row
                .owner(owner) // Belongs to this user
                .name(info.getName()) // Cleaned name
                .age(info.getAge()) // Valid age
                .gender(info.getGender()) // Valid gender
                .build()); // Build the entity
    }

    // Changes a saved passenger (only the owner may do this)
    @Transactional
    public SavedPassenger update(Long ownerId, Long passengerId, PassengerRequest request) {
        SavedPassenger saved = findOwned(ownerId, passengerId); // Loads it or fails
        PassengerInfo info = validate(request); // Reject bad input first
        rejectDuplicate(list(ownerId), info, passengerId); // Another saved row must not match the new details
        saved.setName(info.getName()); // New name
        saved.setAge(info.getAge()); // New age
        saved.setGender(info.getGender()); // New gender
        return savedPassengerRepository.save(saved); // Persist the change
    }

    // Removes a saved passenger (only the owner may do this); past bookings keep their own snapshot
    @Transactional
    public void delete(Long ownerId, Long passengerId) {
        savedPassengerRepository.delete(findOwned(ownerId, passengerId)); // Loads it or fails, then deletes
    }

    // Loads a saved passenger and makes sure it belongs to the caller; the same message is used for "missing" and "not yours"
    private SavedPassenger findOwned(Long ownerId, Long passengerId) {
        SavedPassenger saved = savedPassengerRepository.findById(passengerId) // Look it up
                .orElseThrow(() -> new RuntimeException("Passenger not found")); // Becomes HTTP 400
        if (!saved.getOwner().getId().equals(ownerId)) { // Someone else's passenger
            throw new RuntimeException("Passenger not found"); // Do not reveal that it exists
        }
        return saved; // Safe to use
    }

    // Fails when another saved passenger already has the same name, age and gender
    private void rejectDuplicate(List<SavedPassenger> existing, PassengerInfo info, Long ignoreId) {
        for (SavedPassenger other : existing) { // Compare with each saved passenger
            boolean sameRow = ignoreId != null && other.getId().equals(ignoreId); // The row being edited does not count
            if (!sameRow
                    && other.getName().equalsIgnoreCase(info.getName()) // Same name, ignoring capitals
                    && other.getAge().equals(info.getAge()) // Same age
                    && other.getGender() == info.getGender()) { // Same gender
                throw new RuntimeException(info.getName() + " is already in your saved passengers"); // Becomes HTTP 400
            }
        }
    }
}
