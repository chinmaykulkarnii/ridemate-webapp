package com.ridemate.service;

import com.ridemate.model.User;
import com.ridemate.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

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

    public User updateUser(Long id, User userDetails) {
        User user = getUserById(id);

        user.setFirstName(userDetails.getFirstName());
        user.setLastName(userDetails.getLastName());
        user.setPhoneNumber(userDetails.getPhoneNumber());
        user.setProfilePicture(userDetails.getProfilePicture());

        return userRepository.save(user);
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
}