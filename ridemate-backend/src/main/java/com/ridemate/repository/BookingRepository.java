package com.ridemate.repository;

import com.ridemate.model.Booking;
import com.ridemate.model.enums.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Collection; // Lets us pass several statuses at once
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {
    List<Booking> findByPassengerId(Long passengerId);
    List<Booking> findByRideId(Long rideId);
    List<Booking> findByRideDriverId(Long driverId);
    List<Booking> findByPassengerIdAndStatus(Long passengerId, BookingStatus status);
    // All of a passenger's bookings whose status is one of the given values (e.g. PENDING, CONFIRMED)
    List<Booking> findByPassengerIdAndStatusIn(Long passengerId, Collection<BookingStatus> statuses);
}