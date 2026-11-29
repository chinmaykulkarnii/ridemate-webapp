package com.ridemate.service;

import com.ridemate.dto.request.RideRequest;
import com.ridemate.model.Booking;
import com.ridemate.model.Ride;
import com.ridemate.model.User;
import com.ridemate.model.enums.BookingStatus;
import com.ridemate.model.enums.VehicleType;
import com.ridemate.repository.BookingRepository;
import com.ridemate.repository.RideRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RideService {

    private final RideRepository rideRepository;
    private final UserService userService;
    private final BookingRepository bookingRepository; // Used to find and cancel a ride's bookings
    private final NotificationService notificationService; // Used to notify passengers

    public Ride createRide(Long driverId, RideRequest request) {
        validateTripWindow(request.getDepartureTime(), request.getArrivalTime()); // Reject a missing or backwards time window
        validateSeatLimit(request.getVehicleType(), request.getTotalSeats()); // Reject too many seats for this vehicle
        User driver = userService.getUserById(driverId);

        Ride ride = Ride.builder()
                .driver(driver)
                .origin(request.getOrigin())
                .destination(request.getDestination())
                .departureTime(request.getDepartureTime())
                .arrivalTime(request.getArrivalTime()) // Store the end time the driver entered
                .vehicleType(request.getVehicleType())
                .totalSeats(request.getTotalSeats())
                .availableSeats(request.getTotalSeats())
                .pricePerSeat(request.getPricePerSeat())
                .vehicleModel(request.getVehicleModel())
                .vehicleNumber(request.getVehicleNumber())
                .additionalInfo(request.getAdditionalInfo())
                .build();

        return rideRepository.save(ride);
    }

    public Ride getRideById(Long id) {
        return rideRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Ride not found"));
    }

    public List<Ride> getRidesByDriver(Long driverId) {
        return rideRepository.findByDriverId(driverId);
    }

    public List<Ride> searchRides(String origin, String destination,
                                  LocalDateTime departureTime, LocalDateTime endTime, Integer seatsRequired,
                                  Long searcherId) { // searcherId = logged-in user, whose own rides are hidden
        return rideRepository.searchRides(origin, destination, departureTime, endTime, seatsRequired, searcherId); // endTime = end of the chosen day
    }

    public List<Ride> searchRidesWithFilters(String origin, String destination,
                                             LocalDateTime departureTime, LocalDateTime endTime, Integer seatsRequired,
                                             VehicleType vehicleType, Double maxPrice,
                                             Long searcherId) { // searcherId = logged-in user, whose own rides are hidden
        return rideRepository.searchRidesWithFilters(origin, destination,
                departureTime, endTime, seatsRequired, vehicleType, maxPrice, searcherId); // endTime = end of the chosen day
    }

    // Driver cancels a ride: closes the ride, cancels open bookings, notifies passengers,
    // and counts it against the driver only if some passenger had already been confirmed
    @Transactional
    public Ride cancelRide(Long rideId) {
        Ride ride = getRideById(rideId); // Load the ride being cancelled
        requireOpenRide(ride); // Must be active and not yet departed

        List<Booking> openBookings = bookingRepository.findByRideId(rideId).stream() // All bookings of this ride
                .filter(b -> b.getStatus() == BookingStatus.PENDING || b.getStatus() == BookingStatus.CONFIRMED) // Only ones still alive
                .toList(); // Collect into a list

        boolean hadConfirmed = false; // Will turn true if any passenger was already confirmed
        for (Booking booking : openBookings) { // Cancel each open booking
            if (booking.getStatus() == BookingStatus.CONFIRMED) { // A confirmed passenger is being let down
                hadConfirmed = true; // Remember it for the cancellation counter
            }
            booking.setStatus(BookingStatus.CANCELLED); // Mark the booking cancelled
            booking.setCancelledAt(LocalDateTime.now()); // Record when it was cancelled
            bookingRepository.save(booking); // Save the change
            notificationService.createNotification( // Tell the passenger
                    booking.getPassenger().getId(),
                    "Ride Cancelled",
                    "The driver cancelled the ride from " + ride.getOrigin() + " to " + ride.getDestination() + "."
            );
        }

        ride.setIsActive(false); // Soft-cancel: keep the row so history stays visible
        Ride savedRide = rideRepository.save(ride); // Persist the cancelled ride

        if (hadConfirmed) { // Only count cancellations that affected confirmed passengers
            userService.incrementCancelledRides(ride.getDriver().getId()); // Bump the driver's counter
        }
        return savedRide;
    }

    // Driver changes how many seats the ride offers; it can never drop below the seats already confirmed
    @Transactional
    public Ride updateTotalSeats(Long rideId, Integer newTotalSeats) {
        Ride ride = getRideById(rideId); // Load the ride
        requireOpenRide(ride); // Must be active and not yet departed

        if (newTotalSeats == null || newTotalSeats < 1) { // A ride needs at least one seat
            throw new RuntimeException("Total seats must be at least 1"); // Becomes HTTP 400
        }

        int confirmedSeats = bookingRepository.findByRideId(rideId).stream() // All bookings of this ride
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED) // Only confirmed ones occupy seats
                .mapToInt(Booking::getSeatsBooked) // Seats per booking
                .sum(); // Total confirmed seats

        validateSeatLimit(ride.getVehicleType(), newTotalSeats); // Same vehicle-based cap on edit

        if (newTotalSeats < confirmedSeats) { // Would leave a confirmed passenger without a seat
            throw new RuntimeException("Already " + confirmedSeats
                    + " seat(s) confirmed, so total seats cannot go below " + confirmedSeats); // Becomes HTTP 400
        }

        ride.setTotalSeats(newTotalSeats); // Save the new total
        ride.setAvailableSeats(newTotalSeats - confirmedSeats); // Free seats = total minus confirmed
        return rideRepository.save(ride);
    }

    // Rejects a seat count above what the vehicle type allows (bike 1, car 8)
    private void validateSeatLimit(VehicleType vehicleType, Integer totalSeats) {
        if (vehicleType == null || totalSeats == null) { // Both are required to judge the limit
            throw new RuntimeException("Vehicle type and total seats are required"); // Becomes HTTP 400
        }
        if (totalSeats > vehicleType.getMaxSeats()) { // Over the cap for this vehicle
            throw new RuntimeException(vehicleType + " rides can offer at most "
                    + vehicleType.getMaxSeats() + " seat(s)"); // Becomes HTTP 400
        }
    }

    // Shared guard: only a live ride that has not departed yet can be cancelled or edited
    private void requireOpenRide(Ride ride) {
        if (!Boolean.TRUE.equals(ride.getIsActive())) { // Already cancelled
            throw new RuntimeException("This ride is already cancelled"); // Becomes HTTP 400
        }
        if (ride.getDepartureTime().isBefore(LocalDateTime.now())) { // Trip time has passed
            throw new RuntimeException("This ride has already departed"); // Becomes HTTP 400
        }
    }

    // Makes sure the driver gave an end time and that it comes after the departure time
    private void validateTripWindow(LocalDateTime departureTime, LocalDateTime arrivalTime) {
        if (arrivalTime == null) { // Driver left the end time empty
            throw new RuntimeException("Arrival time is required"); // Becomes HTTP 400 via GlobalExceptionHandler
        }
        if (departureTime == null || !arrivalTime.isAfter(departureTime)) { // End must be strictly after start
            throw new RuntimeException("Arrival time must be after departure time"); // Becomes HTTP 400
        }
    }

    public void updateAvailableSeats(Long rideId, Integer seatsChange) {
        Ride ride = getRideById(rideId);
        ride.setAvailableSeats(ride.getAvailableSeats() + seatsChange);
        rideRepository.save(ride);
    }
}