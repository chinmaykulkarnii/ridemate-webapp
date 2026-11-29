package com.ridemate.dto.request;

import lombok.Data;

@Data // Lombok generates the getter/setter so Jackson can fill this from JSON
public class SeatsUpdateRequest {
    private Integer totalSeats; // New total number of seats the driver is offering
}
