package com.ridemate.geo; // All location maths lives in this one package

// One place as the rest of the app sees it, whichever map provider supplied it.
// lat/lng can be null for an autocomplete suggestion; details(placeId) fills them in.
public record Place(String placeId, String name, String address, Double lat, Double lng) {
}
