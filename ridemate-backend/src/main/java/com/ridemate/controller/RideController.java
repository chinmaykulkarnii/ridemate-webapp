package com.ridemate.controller;

import com.ridemate.dto.request.NearbyRideQuery; // Settings for a "near my pickup point" search
import com.ridemate.dto.request.RideRequest;
import com.ridemate.dto.request.SeatsUpdateRequest;
import com.ridemate.model.Ride;
import com.ridemate.model.User;
import com.ridemate.model.enums.VehicleType;
import com.ridemate.service.RideService;
import com.ridemate.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate; // Date without a time (e.g. 2026-12-05)
import java.time.LocalDateTime; // Date plus time
import java.util.Collections; // Used to return an empty list for past dates
import java.util.List;

@RestController
@RequestMapping("/api/rides")
@RequiredArgsConstructor
@CrossOrigin(origins = "*", maxAge = 3600)
public class RideController {

    private final RideService rideService;
    private final UserService userService;

    @PostMapping
    public ResponseEntity<Ride> createRide(@RequestBody RideRequest request,
                                           Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName());
        return ResponseEntity.ok(rideService.createRide(user.getId(), request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Ride> getRideById(@PathVariable Long id) {
        return ResponseEntity.ok(rideService.getRideById(id));
    }

    @GetMapping("/driver/{driverId}")
    public ResponseEntity<List<Ride>> getRidesByDriver(@PathVariable Long driverId) {
        return ResponseEntity.ok(rideService.getRidesByDriver(driverId));
    }

    @GetMapping("/search")
    public ResponseEntity<List<Ride>> searchRides(
            @RequestParam String origin,
            @RequestParam String destination,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date, // date only, no time
            @RequestParam(defaultValue = "1") Integer seatsRequired,
            @RequestParam(required = false) VehicleType vehicleType,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(required = false) Double originLat, // Passenger's pinned pickup point (optional)
            @RequestParam(required = false) Double originLng,
            @RequestParam(required = false) Double destinationLat, // Passenger's pinned drop point (optional)
            @RequestParam(required = false) Double destinationLng,
            @RequestParam(defaultValue = "5") Double radiusKm, // How far from the pickup point a ride may start
            Authentication authentication) { // Spring injects the logged-in user's authentication

        User searcher = userService.getUserByEmail(authentication.getName()); // Look up who is searching
        LocalDate today = LocalDate.now(); // Today's date on the server
        LocalDate searchDate = (date != null) ? date : today; // No date given -> treat as today

        if (searchDate.isBefore(today)) { // Searching a day that has already passed
            return ResponseEntity.ok(Collections.emptyList()); // Nothing to show for past dates
        }

        // Today -> start from the current time (hide rides that already left); future day -> from 00:00
        LocalDateTime searchFrom = searchDate.equals(today) ? LocalDateTime.now() : searchDate.atStartOfDay();
        // End of the search window = start of the next day, so only the chosen date is covered
        LocalDateTime searchTo = searchDate.plusDays(1).atStartOfDay();

        if (originLat != null || originLng != null) { // A pickup point was pinned: search by distance, nearest first
            return ResponseEntity.ok(rideService.searchNearby(new NearbyRideQuery(
                    originLat, originLng, destinationLat, destinationLng, destination,
                    radiusKm, searchFrom, searchTo, seatsRequired, vehicleType, maxPrice, searcher.getId())));
        }

        if (vehicleType != null || maxPrice != null) {
            return ResponseEntity.ok(rideService.searchRidesWithFilters(
                    origin, destination, searchFrom, searchTo, seatsRequired, vehicleType, maxPrice, searcher.getId()));
        }

        return ResponseEntity.ok(rideService.searchRides(
                origin, destination, searchFrom, searchTo, seatsRequired, searcher.getId()));
    }

    // Driver changes only the seat count (route and time stay fixed, like BlaBlaCar)
    @PutMapping("/{id}/seats")
    public ResponseEntity<Ride> updateSeats(@PathVariable Long id,
                                            @RequestBody SeatsUpdateRequest request,
                                            Authentication authentication) {
        Ride ride = rideService.getRideById(id); // Load the ride
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling

        if (!ride.getDriver().getId().equals(user.getId())) { // Only the ride's driver may edit it
            return ResponseEntity.status(403).build();
        }

        return ResponseEntity.ok(rideService.updateTotalSeats(id, request.getTotalSeats()));
    }

    // Driver cancels the whole ride
    @PutMapping("/{id}/cancel")
    public ResponseEntity<Ride> cancelRide(@PathVariable Long id,
                                           Authentication authentication) {
        Ride ride = rideService.getRideById(id); // Load the ride
        User user = userService.getUserByEmail(authentication.getName()); // Who is calling

        if (!ride.getDriver().getId().equals(user.getId())) { // Only the ride's driver may cancel it
            return ResponseEntity.status(403).build();
        }

        return ResponseEntity.ok(rideService.cancelRide(id));
    }
}