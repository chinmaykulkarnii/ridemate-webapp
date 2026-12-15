package com.ridemate.geo; // All location maths lives in this one package

import java.util.List; // Suggestions come back as a list

// The app talks ONLY to this interface. To change map provider (Ola, Google, Mapbox...) you write one
// new class that implements it; controllers, services and tests stay untouched.
public interface GeocodingService {

    // Suggestions for text typed so far (apartment, tower, street, area...). Returns an empty list for short input.
    List<Place> autocomplete(String query);

    // Exact coordinates of a suggestion the user picked
    Place details(String placeId);

    // Human-readable address for a point (GPS fix or a pin dropped on the map)
    Place reverse(double lat, double lng);
}
