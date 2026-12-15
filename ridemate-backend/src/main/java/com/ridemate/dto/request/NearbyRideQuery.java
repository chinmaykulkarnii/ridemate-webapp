package com.ridemate.dto.request; // Same package as the other request objects

import com.ridemate.model.enums.VehicleType; // Optional vehicle filter
import java.time.LocalDateTime; // Search window

// Everything a "rides near my pickup point" search needs, bundled so the method does not take 12 loose parameters
public record NearbyRideQuery(
        Double originLat, // Passenger's pickup point (required for a nearby search)
        Double originLng,
        Double destinationLat, // Passenger's drop point (optional)
        Double destinationLng,
        String destinationText, // Typed destination, used when a ride has no drop coordinates
        Double radiusKm, // How far from the pickup point a ride may start (null = default)
        LocalDateTime from, // Earliest departure
        LocalDateTime to, // Departure must be before this moment
        Integer seatsRequired, // Seats the passenger needs
        VehicleType vehicleType, // Optional: CAR or BIKE only
        Double maxPrice, // Optional: price ceiling per seat
        Long searcherId) { // The searching user, whose own rides are hidden
}
