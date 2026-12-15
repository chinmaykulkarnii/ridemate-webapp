package com.ridemate.geo; // All location maths lives in this one package

// A rectangle on the map described by its four edges, in degrees.
// It is the cheap first filter: the database only needs two BETWEEN checks to find rides inside it.
public record BoundingBox(double minLat, double maxLat, double minLng, double maxLng) { // A record is an immutable data holder

    // True when the point lies inside (or exactly on the edge of) this rectangle
    public boolean contains(double lat, double lng) {
        return lat >= minLat && lat <= maxLat // Between the south and north edges
                && lng >= minLng && lng <= maxLng; // and between the west and east edges
    }
}
