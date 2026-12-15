package com.ridemate.controller; // Same package as the other controllers

import com.ridemate.geo.GeocodingService; // The provider-neutral interface (never Ola directly)
import com.ridemate.geo.Place; // One place with coordinates
import lombok.RequiredArgsConstructor; // Lombok writes the constructor for the final field
import org.springframework.web.bind.annotation.GetMapping; // Maps a method to HTTP GET
import org.springframework.web.bind.annotation.RequestMapping; // Common URL prefix
import org.springframework.web.bind.annotation.RequestParam; // Reads ?name=value from the URL
import org.springframework.web.bind.annotation.RestController; // JSON controller
import java.util.List; // Suggestions

// Location endpoints for the "From / To" boxes. The browser never sees the map provider's API key:
// it calls us, we call the provider. Login is required (SecurityConfig: anyRequest().authenticated()).
@RestController
@RequestMapping("/api/places")
@RequiredArgsConstructor
public class PlaceController {

    private final GeocodingService geocodingService; // Ola today, anything tomorrow

    // GET /api/places/autocomplete?q=koramangala  ->  suggestions while the user types
    @GetMapping("/autocomplete")
    public List<Place> autocomplete(@RequestParam("q") String query) {
        return geocodingService.autocomplete(query);
    }

    // GET /api/places/details?placeId=...  ->  coordinates of the suggestion the user clicked
    @GetMapping("/details")
    public Place details(@RequestParam("placeId") String placeId) {
        return geocodingService.details(placeId);
    }

    // GET /api/places/reverse?lat=19.2&lng=72.9  ->  address for "my location" or a map pin
    @GetMapping("/reverse")
    public Place reverse(@RequestParam("lat") double lat, @RequestParam("lng") double lng) {
        return geocodingService.reverse(lat, lng);
    }
}
