package com.ridemate.model.enums;

public enum BookingStatus {
    PENDING,
    CONFIRMED,
    CANCELLED,
    COMPLETED,
    DECLINED // Driver refused the request, or it no longer fitted the free seats
}