package com.ridemate.model.enums;

public enum VehicleType {
    BIKE(1), // A bike carries only one passenger
    CAR(8); // A car can offer up to 8 passenger seats

    private final int maxSeats; // Highest number of passenger seats allowed for this vehicle

    VehicleType(int maxSeats) { // Constructor runs once per constant above
        this.maxSeats = maxSeats; // Store the limit
    }

    public int getMaxSeats() { // Lets other classes read the limit
        return maxSeats;
    }
}
