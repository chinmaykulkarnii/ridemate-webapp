package com.ridemate.repository;

import com.ridemate.model.Booking;
import com.ridemate.model.enums.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query; // Lets us write the count query by hand
import org.springframework.data.repository.query.Param; // Names the query inputs
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime; // "Now", to tell finished rides from upcoming ones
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

    // How many of a driver's rides are completed: not cancelled, already arrived, and with at least one
    // passenger who really travelled (counted once per ride, however many passengers it carried)
    @Query("SELECT COUNT(DISTINCT b.ride.id) FROM Booking b " +
            "WHERE b.ride.driver.id = :driverId " +
            "AND b.ride.isActive = true " + // A ride the driver cancelled does not count
            "AND b.ride.arrivalTime < :now " + // The trip is over
            "AND b.status IN (:statuses)") // Confirmed (or completed) passengers only
    long countCompletedRidesByDriver(@Param("driverId") Long driverId,
                                     @Param("now") LocalDateTime now,
                                     @Param("statuses") Collection<BookingStatus> statuses);
}