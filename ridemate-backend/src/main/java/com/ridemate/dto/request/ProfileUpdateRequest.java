package com.ridemate.dto.request; // Same package as the other request bodies

import com.ridemate.model.Gender; // MALE, FEMALE, OTHER, PREFER_NOT_TO_SAY
import lombok.Data; // Getters and setters

// What the profile form sends. Only these fields can be changed, so nothing else on the user can be overwritten.
@Data // Lombok generates getters and setters
public class ProfileUpdateRequest {
    private String firstName; // Required
    private String lastName; // Required
    private String phoneNumber; // Optional; an Indian mobile number
    private String city; // Optional
    private String about; // Optional, up to 200 characters
    private Gender gender; // Optional
}
