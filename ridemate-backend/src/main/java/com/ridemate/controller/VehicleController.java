package com.ridemate.controller; // Same package as the other controllers

import com.ridemate.dto.request.VehicleRequest; // Request body
import com.ridemate.model.SavedVehicle; // Response type
import com.ridemate.model.User; // Logged-in user
import com.ridemate.service.UserService; // Finds the logged-in user
import com.ridemate.service.VehicleService; // Business rules
import lombok.RequiredArgsConstructor; // Lombok writes the constructor
import org.springframework.http.ResponseEntity; // HTTP response wrapper
import org.springframework.security.core.Authentication; // Who is calling
import org.springframework.web.bind.annotation.*; // REST annotations
import java.util.List; // List type

// The logged-in driver's saved vehicles; every call only touches the caller's own list
@RestController // Returns JSON
@RequestMapping("/api/vehicles") // Base URL
@RequiredArgsConstructor // Injects the final fields
public class VehicleController {

    private final VehicleService vehicleService; // Business rules
    private final UserService userService; // Finds the caller

    @GetMapping // GET /api/vehicles
    public ResponseEntity<List<SavedVehicle>> list(Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(vehicleService.list(user.getId())); // Their saved vehicles, most recently used first
    }

    @PostMapping // POST /api/vehicles
    public ResponseEntity<SavedVehicle> add(@RequestBody VehicleRequest request, Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(vehicleService.add(user.getId(), request)); // Save and return the new row
    }

    @PutMapping("/{id}") // PUT /api/vehicles/{id}
    public ResponseEntity<SavedVehicle> update(@PathVariable Long id, @RequestBody VehicleRequest request,
                                               Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        return ResponseEntity.ok(vehicleService.update(user.getId(), id, request)); // Update and return it
    }

    @DeleteMapping("/{id}") // DELETE /api/vehicles/{id}
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling
        vehicleService.delete(user.getId(), id); // Remove it (owner only)
        return ResponseEntity.noContent().build(); // 204: done, nothing to return
    }
}
