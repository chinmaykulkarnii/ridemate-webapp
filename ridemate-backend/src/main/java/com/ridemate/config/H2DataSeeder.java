package com.ridemate.config; // Same package as the other config classes

import com.ridemate.model.Gender; // Enum used for the gender column
import com.ridemate.model.User; // The user table entity we will fill
import com.ridemate.model.UserRole; // Roles: publisher, consumer, admin
import com.ridemate.repository.UserRepository; // Lets us save users to the database
import lombok.RequiredArgsConstructor; // Lombok writes the constructor for the final fields below
import org.springframework.boot.CommandLineRunner; // Marks code that runs once right after startup
import org.springframework.context.annotation.Profile; // Restricts this class to a named profile
import org.springframework.security.crypto.password.PasswordEncoder; // Hashes passwords like the real signup does
import org.springframework.stereotype.Component; // Makes Spring create and run this class

@Component // Spring picks this class up automatically
@Profile("h2") // IMPORTANT: runs ONLY with the h2 profile, never against real MySQL
@RequiredArgsConstructor // Injects the two dependencies below
public class H2DataSeeder implements CommandLineRunner { // CommandLineRunner = "run me once at startup"

    private final UserRepository userRepository; // Used to save the test users
    private final PasswordEncoder passwordEncoder; // BCrypt encoder defined in SecurityConfig

    @Override // Implements the method CommandLineRunner requires
    public void run(String... args) { // Spring calls this after the app has started
        // Every test user shares this plain password; it is stored hashed, like real users
        String hashed = passwordEncoder.encode("password123");

        // A driver who can publish rides
        save("driver@ridemate.com", "Dev", "Driver", Gender.MALE, hashed, UserRole.RIDE_PUBLISHER, UserRole.RIDE_CONSUMER);
        // A passenger who can only book rides
        save("passenger@ridemate.com", "Pia", "Passenger", Gender.FEMALE, hashed, UserRole.RIDE_CONSUMER);
        // An admin with full access
        save("admin@ridemate.com", "Ada", "Admin", Gender.OTHER, hashed, UserRole.ADMIN);

        // Print the logins so you never have to remember them
        System.out.println("H2 test users ready. Login with e.g. driver@ridemate.com / password123");
    }

    // Small helper so each user takes one line instead of ten
    private void save(String email, String first, String last, Gender gender, String hashed, UserRole... roles) {
        User user = User.builder() // Lombok builder fills defaults (ratings, timestamps) for us
                .email(email) // Login id
                .password(hashed) // Hashed password
                .firstName(first) // Required column
                .lastName(last) // Required column
                .gender(gender) // Optional column
                .provider("LOCAL") // Same value normal signup uses
                .isEmailVerified(true) // Skip any verification gate
                .build(); // Create the object
        for (UserRole role : roles) { // Loop over the roles given
            user.addRole(role); // Attach each role
        }
        userRepository.save(user); // INSERT the user into H2
    }
}
