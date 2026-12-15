package com.ridemate.dto.request;

import com.ridemate.model.enums.VehicleType;
import lombok.Data;
import java.time.LocalDateTime;

@Data
public class RideRequest {
    private String origin;
    private String destination;
    private Double originLat; // Exact starting point picked on the screen (optional; older clients send none)
    private Double originLng;
    private Double destinationLat; // Exact drop point (optional)
    private Double destinationLng;
    private LocalDateTime departureTime;
    private LocalDateTime arrivalTime; // Expected end time of the trip, sent by the driver
    private VehicleType vehicleType;
    private Integer totalSeats;
    private Double pricePerSeat;
    private String vehicleModel;
    private String vehicleNumber;
    private String vehicleColor; // One of the allowed colours, e.g. "White"
    private String additionalInfo;
    private Boolean womenOnly; // True = only women may book this ride
    private Boolean acOn; // True = AC on, false = AC off, null = not specified
    private Boolean noSmoking; // True = smoking is not allowed
    private Boolean maxTwoInBack; // True = at most two passengers in the back seat (cars only)
    private Long savedVehicleId; // Set when the driver picked one of their saved vehicles
    private Boolean saveVehicle; // True = keep a newly typed vehicle for next time
}