package com.ridemate.service;

import com.ridemate.dto.request.LoginRequest;
import com.ridemate.dto.request.SignupRequest;
import com.ridemate.dto.response.JwtResponse;
import com.ridemate.model.User;
import com.ridemate.model.UserRole;
import com.ridemate.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public User login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid credentials"));

        if (user.getPassword() == null) {
            throw new RuntimeException("This account uses OAuth. Please login with " + user.getProvider());
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid credentials");
        }

        return user;
    }

    public User signup(SignupRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email already exists");
        }

        // Every new account starts as a passenger only.
        // RIDE_PUBLISHER is NOT granted here — it is earned by registering a vehicle,
        // which is what gates the "Post a Ride" capability across the whole application.
        Set<UserRole> roles = new HashSet<>();
        roles.add(UserRole.RIDE_CONSUMER);

        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .phoneNumber(request.getPhoneNumber())
                .provider("LOCAL")
                .roles(roles)
                .build();

        return userRepository.save(user);
    }
}