package com.ridemate.controller; // Same package as the other controllers

import com.ridemate.dto.request.PassengerRequest; // Request body
import com.ridemate.model.SavedPassenger; // Response type
import com.ridemate.model.User; // Logged-in user
import com.ridemate.service.PassengerService; // Business rules
import com.ridemate.service.UserService; // Finds the logged-in user
import lombok.RequiredArgsConstructor; // Lombok writes the constructor
import org.springframework.http.ResponseEntity; // HTTP response wrapper
import org.springframework.security.core.Authentication; // Who is calling
import org.springframework.web.bind.annotation.*; // REST annotations
import java.util.List; // List type

// The logged-in user's saved passengers ("co-travellers"); every call only touches the caller's own list
@RestController // Returns JSON
@RequestMapping("/api/passengers") // Base URL
@RequiredArgsConstructor // Injects the final fields
public class PassengerController {

    private final PassengerService passengerService; // Business rules
    private final UserService userService; // Finds the caller

    @GetMapping // GET /api/passengers
    public ResponseEntity<List<SavedPassenger>> list(Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(passengerService.list(user.getId())); // Their saved passengers
    }

    @PostMapping // POST /api/passengers
    public ResponseEntity<SavedPassenger> add(@RequestBody PassengerRequest request, Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(passengerService.add(user.getId(), request)); // Save and return the new row
    }

    @PutMapping("/{id}") // PUT /api/passengers/{id}
    public ResponseEntity<SavedPassenger> update(@PathVariable Long id, @RequestBody PassengerRequest request,
                                                 Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(passengerService.update(user.getId(), id, request)); // Update and return it
    }

    @DeleteMapping("/{id}") // DELETE /api/passengers/{id}
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        passengerService.delete(user.getId(), id); // Remove it (owner only)
        return ResponseEntity.noContent().build(); // 204: done, nothing to return
    }
}
