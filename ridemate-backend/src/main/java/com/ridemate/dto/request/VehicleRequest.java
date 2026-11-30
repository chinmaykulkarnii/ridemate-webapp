package com.ridemate.dto.request; // Same package as the other request bodies

import com.ridemate.model.enums.VehicleType; // CAR or BIKE
import lombok.AllArgsConstructor; // Constructor with every field
import lombok.Data; // Getters and setters
import lombok.NoArgsConstructor; // Empty constructor for JSON reading

// One vehicle as typed by a driver (when saving a vehicle, and inside ride creation after cleaning)
@Data // Lombok generates getters and setters
@NoArgsConstructor // Jackson needs an empty constructor
@AllArgsConstructor // Lets the service build a cleaned copy in one line
public class VehicleRequest {
    private VehicleType vehicleType; // CAR or BIKE
    private String model; // e.g. "Honda City"
    private String number; // e.g. "MH-12-AB-1234" (cleaned to "MH12AB1234")
    private String color; // One of the allowed colours, e.g. "White"
}
