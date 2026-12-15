package com.ridemate.geo; // All location maths lives in this one package

// Thrown when the map provider cannot answer (no API key, network down, provider error).
// GlobalExceptionHandler turns it into HTTP 503 so the screen can say "search is unavailable".
public class GeocodingUnavailableException extends RuntimeException {

    public GeocodingUnavailableException(String message) {
        super(message); // Deliberately NO cause: causes can contain the request URL, which holds the API key
    }
}
