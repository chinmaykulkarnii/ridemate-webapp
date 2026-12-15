package com.ridemate.geo; // All location maths lives in this one package

// Pure maths for distances on the Earth. No Spring, no database, no network: easy to unit test.
public final class GeoUtils { // final + private constructor = a toolbox that is never instantiated

    public static final double EARTH_RADIUS_KM = 6371.0; // Average radius of the Earth in kilometres

    private GeoUtils() { // Nobody should create an instance of this class
    }

    // True when both numbers exist and are real map coordinates (latitude -90..90, longitude -180..180)
    public static boolean isValidCoordinate(Double lat, Double lng) {
        return lat != null && lng != null // Both must be present
                && !lat.isNaN() && !lng.isNaN() // NaN is not a place
                && lat >= -90 && lat <= 90 // Latitude runs pole to pole
                && lng >= -180 && lng <= 180; // Longitude wraps around the globe
    }

    // Haversine formula: straight-line ("as the crow flies") distance in km between two points on a sphere
    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1); // Latitude difference, converted to radians (Math.sin needs radians)
        double dLng = Math.toRadians(lng2 - lng1); // Longitude difference, also in radians
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) // How far apart the points are north-south
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) // Longitude lines get closer towards the poles
                * Math.sin(dLng / 2) * Math.sin(dLng / 2); // How far apart the points are east-west
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1.0, Math.sqrt(a))); // min() guards against tiny rounding above 1
    }

    // The smallest lat/long rectangle that fully contains the circle of radiusKm around (lat, lng).
    // Uses the exact spherical formula, so every point inside the circle is guaranteed to be inside the box.
    // Limitation: it does not wrap across the 180th meridian (irrelevant for India).
    public static BoundingBox boundingBox(double lat, double lng, double radiusKm) {
        double angular = radiusKm / EARTH_RADIUS_KM; // Radius expressed as an angle at the Earth's centre
        double latRad = Math.toRadians(lat); // Centre latitude in radians
        double minLatRad = latRad - angular; // Southern edge
        double maxLatRad = latRad + angular; // Northern edge
        double halfPi = Math.PI / 2; // 90 degrees in radians
        if (minLatRad <= -halfPi || maxLatRad >= halfPi) { // The circle covers a pole, so every longitude is possible
            return new BoundingBox(
                    Math.toDegrees(Math.max(minLatRad, -halfPi)), // Cannot go south of the south pole
                    Math.toDegrees(Math.min(maxLatRad, halfPi)), // Cannot go north of the north pole
                    -180.0, 180.0); // The whole globe east-west
        }
        double lngSpan = Math.asin(Math.sin(angular) / Math.cos(latRad)); // Exact east-west reach of the circle (radians)
        double lngRad = Math.toRadians(lng); // Centre longitude in radians
        return new BoundingBox(
                Math.toDegrees(minLatRad), // West/south/east/north edges converted back to degrees
                Math.toDegrees(maxLatRad),
                Math.max(-180.0, Math.toDegrees(lngRad - lngSpan)), // Clamp to the valid longitude range
                Math.min(180.0, Math.toDegrees(lngRad + lngSpan)));
    }
}
