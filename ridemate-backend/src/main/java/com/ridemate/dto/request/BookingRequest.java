package com.ridemate.dto.request;

import lombok.Data;
import java.util.List; // List type for the travellers

@Data
public class BookingRequest {
    private Long rideId;
    private Integer seatsBooked;
    private List<PassengerRequest> passengers; // One entry per seat: name, age, gender
}