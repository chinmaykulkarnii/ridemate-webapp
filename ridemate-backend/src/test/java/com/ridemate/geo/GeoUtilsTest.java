package com.ridemate.geo; // Tests live in the same package as the class they check

import org.junit.jupiter.api.Test; // Marks a method as a test
import java.util.Random; // Repeatable random numbers (fixed seed)
import static org.junit.jupiter.api.Assertions.*; // assertEquals, assertTrue ...

class GeoUtilsTest {

    @Test
    void samePointIsZeroKm() {
        assertEquals(0.0, GeoUtils.haversineKm(19.2, 72.97, 19.2, 72.97), 1e-9); // No distance between a point and itself
    }

    @Test
    void delhiToMumbaiIsAbout1148Km() {
        // Reference value computed independently with Python's math module (R = 6371 km)
        assertEquals(1148.1, GeoUtils.haversineKm(28.6139, 77.2090, 19.0760, 72.8777), 0.5);
    }

    @Test
    void oneDegreeOfLatitudeIsAbout111Km() {
        assertEquals(111.19, GeoUtils.haversineKm(19, 72, 20, 72), 0.05); // Latitude degrees are the same length everywhere
    }

    @Test
    void oneDegreeOfLongitudeIsShorterAwayFromTheEquator() {
        assertEquals(105.14, GeoUtils.haversineKm(19, 72, 19, 73), 0.05); // At 19 degrees north a longitude degree shrinks
    }

    @Test
    void quarterOfTheEquatorIsAbout10007Km() {
        assertEquals(10007.54, GeoUtils.haversineKm(0, 0, 0, 90), 0.05); // 90 degrees of the equator
    }

    @Test
    void distanceIsSymmetric() {
        double ab = GeoUtils.haversineKm(19.186, 72.971, 19.1726, 72.9564); // A to B
        double ba = GeoUtils.haversineKm(19.1726, 72.9564, 19.186, 72.971); // B to A
        assertEquals(ab, ba, 1e-9); // Same road both ways
        assertEquals(2.14, ab, 0.02); // Thane station to Mulund station, reference computed in Python
    }

    @Test
    void validatesCoordinates() {
        assertTrue(GeoUtils.isValidCoordinate(19.2, 72.97)); // A normal point
        assertTrue(GeoUtils.isValidCoordinate(-90.0, 180.0)); // Edges are allowed
        assertFalse(GeoUtils.isValidCoordinate(90.1, 0.0)); // Latitude too big
        assertFalse(GeoUtils.isValidCoordinate(0.0, -180.1)); // Longitude too small
        assertFalse(GeoUtils.isValidCoordinate(null, 72.0)); // Missing latitude
        assertFalse(GeoUtils.isValidCoordinate(19.0, null)); // Missing longitude
        assertFalse(GeoUtils.isValidCoordinate(Double.NaN, 72.0)); // Not a number
    }

    @Test
    void boundingBoxContainsEveryPointOfTheCircle() {
        double centreLat = 19.2; // Around Thane
        double centreLng = 72.97;
        double radiusKm = 5.0;
        BoundingBox box = GeoUtils.boundingBox(centreLat, centreLng, radiusKm);
        Random random = new Random(42); // Fixed seed: the test gives the same result every run
        int insideCircle = 0; // Counts how many sample points really fall in the circle
        for (int i = 0; i < 20000; i++) {
            double lat = centreLat + (random.nextDouble() - 0.5) * 0.12; // Samples wider than the box on purpose
            double lng = centreLng + (random.nextDouble() - 0.5) * 0.12;
            if (GeoUtils.haversineKm(centreLat, centreLng, lat, lng) <= radiusKm) {
                insideCircle++;
                assertTrue(box.contains(lat, lng), "A point inside the circle escaped the box: " + lat + "," + lng);
            }
        }
        assertTrue(insideCircle > 1000, "The test sampled too few points to mean anything");
    }

    @Test
    void boundingBoxSizeMatchesTheRadius() {
        BoundingBox box = GeoUtils.boundingBox(19.2, 72.97, 5.0);
        assertEquals(0.0899, box.maxLat() - box.minLat(), 0.0005); // 2 x 0.04497 degrees of latitude
        assertEquals(0.0952, box.maxLng() - box.minLng(), 0.0005); // 2 x 0.04761 degrees of longitude (wider: lines converge)
    }

    @Test
    void boundingBoxNearThePoleCoversEveryLongitude() {
        BoundingBox box = GeoUtils.boundingBox(89.9, 10.0, 50.0); // The circle swallows the pole
        assertEquals(-180.0, box.minLng(), 1e-9);
        assertEquals(180.0, box.maxLng(), 1e-9);
        assertEquals(90.0, box.maxLat(), 1e-9); // Cannot go past the pole
    }
}
