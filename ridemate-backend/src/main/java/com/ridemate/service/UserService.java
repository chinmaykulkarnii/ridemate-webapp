package com.ridemate.service;

import com.ridemate.dto.request.ProfileUpdateRequest; // Checked profile fields
import com.ridemate.model.User;
import com.ridemate.model.enums.BookingStatus; // Which bookings count as travelled
import com.ridemate.repository.BookingRepository; // Counts completed rides
import com.ridemate.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime; // Used to stamp the update time
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern; // Rules for names and phone numbers

@Service
@RequiredArgsConstructor
public class UserService {

    // A name or place: starts with a letter, then letters, spaces, dots, apostrophes and hyphens
    private static final Pattern NAME_PATTERN = Pattern.compile("^\\p{L}[\\p{L} .'’-]*$");
    // Indian mobile number: 10 digits, the first one 6 to 9
    private static final Pattern PHONE_PATTERN = Pattern.compile("^[6-9][0-9]{9}$");

    private final UserRepository userRepository;
    private final BookingRepository bookingRepository; // Used to count a driver's completed rides

    // Bookings whose passengers actually travelled
    private static final List<BookingStatus> TRAVELLED = List.of(BookingStatus.CONFIRMED, BookingStatus.COMPLETED);

    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // Changes the editable profile fields of a user after checking every one of them
    public User updateProfile(Long id, ProfileUpdateRequest request) {
        User user = getUserById(id); // Load the user
        String firstName = cleanName(request.getFirstName(), "First name"); // Required, letters only
        String lastName = cleanName(request.getLastName(), "Last name"); // Required, letters only
        String phone = cleanPhone(request.getPhoneNumber()); // Empty or a 10-digit mobile number
        String city = cleanCity(request.getCity()); // Empty or a place name
        String about = cleanAbout(request.getAbout()); // Empty or a short text

        user.setFirstName(firstName); // Save the checked values
        user.setLastName(lastName);
        user.setPhoneNumber(phone);
        user.setCity(city);
        user.setAbout(about);
        user.setGender(request.getGender()); // Optional, any valid value or empty
        user.setUpdatedAt(LocalDateTime.now()); // Remember when it changed
        return userRepository.save(user);
    }

    // A person's name: starts with a letter, then letters, spaces, dots, apostrophes and hyphens; 1 to 40 characters
    private String cleanName(String value, String label) {
        String name = value == null ? "" : value.trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (name.isEmpty() || name.length() > 40 || !NAME_PATTERN.matcher(name).matches()) { // Length and character rule
            throw new RuntimeException(label + " must be 1 to 40 letters"); // Becomes HTTP 400
        }
        return name; // Ready to store
    }

    // A mobile number: spaces, hyphens, +91 and a leading 0 are dropped; what remains must be 10 digits starting 6-9
    private String cleanPhone(String value) {
        if (value == null || value.isBlank()) return null; // Phone is optional
        String digits = value.replaceAll("[\\s-]", ""); // Remove spaces and hyphens
        if (digits.startsWith("+91")) digits = digits.substring(3); // Country code
        else if (digits.startsWith("0")) digits = digits.substring(1); // Trunk prefix
        if (!PHONE_PATTERN.matcher(digits).matches()) { // Must be a valid Indian mobile number
            throw new RuntimeException("Enter a 10-digit mobile number, for example 9876543210"); // Becomes HTTP 400
        }
        return digits; // Stored as plain digits
    }

    // A city or area: optional, letters with spaces, dots, apostrophes and hyphens, 2 to 60 characters
    private String cleanCity(String value) {
        if (value == null || value.isBlank()) return null; // City is optional
        String city = value.trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (city.length() < 2 || city.length() > 60 || !NAME_PATTERN.matcher(city).matches()) { // Length and character rule
            throw new RuntimeException("City must be 2 to 60 letters"); // Becomes HTTP 400
        }
        return city; // Ready to store
    }

    // The about text: optional, up to 200 characters
    private String cleanAbout(String value) {
        if (value == null || value.isBlank()) return null; // About is optional
        String about = value.replace("\r\n", "\n").trim(); // Unify line breaks and trim
        if (about.length() > 200) { // Column limit
            throw new RuntimeException("About can be at most 200 characters"); // Becomes HTTP 400
        }
        return about; // Ready to store
    }

    // Adds one to the driver's cancelled-ride counter (used later for a reliability tag)
    public void incrementCancelledRides(Long userId) {
        User user = getUserById(userId); // Load the driver
        int current = user.getCancelledRidesCount() == null ? 0 : user.getCancelledRidesCount(); // Treat missing value as 0
        user.setCancelledRidesCount(current + 1); // Count this cancellation
        userRepository.save(user); // Persist the new count
    }

    public void updateUserRating(Long userId) {
        User user = getUserById(userId);
        // Rating calculation will be done in RatingService
        userRepository.save(user);
    }

    // Fills in User.completedRides for each driver (one count query per distinct driver, not per ride)
    public void attachCompletedRides(Collection<User> drivers) {
        LocalDateTime now = LocalDateTime.now(); // One clock reading for the whole batch
        Map<Long, Long> counts = new HashMap<>(); // driver id -> count, so a repeated driver is counted once
        for (User driver : drivers) {
            if (driver == null || driver.getId() == null) continue; // Nothing to count for
            driver.setCompletedRides(counts.computeIfAbsent(driver.getId(),
                    id -> bookingRepository.countCompletedRidesByDriver(id, now, TRAVELLED)));
        }
    }
}
