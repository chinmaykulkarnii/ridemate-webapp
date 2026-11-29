package com.ridemate.service;

import com.ridemate.dto.request.BookingRequest;
import com.ridemate.model.Booking;
import com.ridemate.model.Ride;
import com.ridemate.model.User;
import com.ridemate.model.enums.BookingStatus;
import com.ridemate.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final RideService rideService;
    private final UserService userService;
    private final NotificationService notificationService;

    @Transactional
    public Booking createBooking(Long bookerId, BookingRequest request) {
        User passenger = userService.getUserById(bookerId);
        Ride ride = rideService.getRideById(request.getRideId());

        if (!Boolean.TRUE.equals(ride.getIsActive())) { // Ride was cancelled by its driver
            throw new RuntimeException("This ride has been cancelled"); // Becomes HTTP 400
        }

        if (ride.getDriver().getId().equals(bookerId)) { // The user is the driver of this very ride
            throw new RuntimeException("You cannot book your own ride"); // Becomes HTTP 400
        }

        checkForTimeConflict(bookerId, ride); // Reject if the user is already busy during this ride

        if (ride.getAvailableSeats() < request.getSeatsBooked()) {
            throw new RuntimeException("Not enough available seats");
        }

        Booking booking = Booking.builder()
                .ride(ride)
                .passenger(passenger)
                .seatsBooked(request.getSeatsBooked())
                .status(BookingStatus.PENDING)
                .build();

        Booking savedBooking = bookingRepository.save(booking);

        // Send notification to driver
        notificationService.createNotification(
                ride.getDriver().getId(),
                "New Booking Request",
                passenger.getFirstName() + " " + passenger.getLastName() +
                        " has requested " + request.getSeatsBooked() + " seat(s) for your ride."
        );

        return savedBooking;
    }

    // Fallback trip length (hours) for older rides that were posted before end time existed
    private static final long DEFAULT_TRIP_HOURS = 2;

    // Throws if the user already has a commitment (driving or booked) that overlaps the target ride
    private void checkForTimeConflict(Long userId, Ride targetRide) {
        LocalDateTime newStart = targetRide.getDepartureTime(); // When the ride they want begins
        LocalDateTime newEnd = endOf(targetRide); // When the ride they want ends

        for (Ride driving : rideService.getRidesByDriver(userId)) { // Rides this user has posted as a driver
            if (Boolean.TRUE.equals(driving.getIsActive()) // Ignore deleted (inactive) rides
                    && overlaps(newStart, newEnd, driving.getDepartureTime(), endOf(driving))) { // Time windows clash
                throw new RuntimeException("This ride overlaps with a ride you are driving"); // Becomes HTTP 400
            }
        }

        List<Booking> activeBookings = bookingRepository.findByPassengerIdAndStatusIn(
                userId, List.of(BookingStatus.PENDING, BookingStatus.CONFIRMED)); // Bookings that still hold a time slot
        for (Booking existing : activeBookings) { // Check each existing booking
            Ride bookedRide = existing.getRide(); // The ride that booking belongs to
            if (overlaps(newStart, newEnd, bookedRide.getDepartureTime(), endOf(bookedRide))) { // Time windows clash
                throw new RuntimeException("This ride overlaps with another booking you already have"); // Becomes HTTP 400
            }
        }
    }

    // End time of a ride; falls back to departure + default length when the ride has no end time
    private LocalDateTime endOf(Ride ride) {
        return ride.getArrivalTime() != null
                ? ride.getArrivalTime() // Use the driver's own end time when present
                : ride.getDepartureTime().plusHours(DEFAULT_TRIP_HOURS); // Otherwise assume a default duration
    }

    // Two time windows overlap when each one starts before the other ends (touching edges do not count)
    private boolean overlaps(LocalDateTime startA, LocalDateTime endA, LocalDateTime startB, LocalDateTime endB) {
        return startA.isBefore(endB) && startB.isBefore(endA);
    }

    @Transactional
    public Booking confirmBooking(Long bookingId, Long driverId) {
        Booking booking = getBookingById(bookingId);

        if (!booking.getRide().getDriver().getId().equals(driverId)) {
            throw new RuntimeException("Only the driver can confirm this booking");
        }

        if (booking.getStatus() != BookingStatus.PENDING) {
            throw new RuntimeException("Booking is not in pending status");
        }

        if (booking.getSeatsBooked() > booking.getRide().getAvailableSeats()) { // Driver may have reduced total seats meanwhile
            throw new RuntimeException("Not enough seats left to confirm this booking"); // Becomes HTTP 400
        }

        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setConfirmedAt(LocalDateTime.now());

        // Update available seats
        rideService.updateAvailableSeats(
                booking.getRide().getId(),
                -booking.getSeatsBooked()
        );

        Booking savedBooking = bookingRepository.save(booking);

        // Send notification to passenger
        notificationService.createNotification(
                booking.getPassenger().getId(),
                "Booking Confirmed",
                "Your booking has been confirmed by the driver."
        );

        return savedBooking;
    }

    @Transactional
    public Booking cancelBooking(Long bookingId, Long userId) {
        Booking booking = getBookingById(bookingId);

        if (!booking.getPassenger().getId().equals(userId) &&
                !booking.getRide().getDriver().getId().equals(userId)) {
            throw new RuntimeException("Unauthorized to cancel this booking");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new RuntimeException("Booking is already cancelled");
        }

        BookingStatus previousStatus = booking.getStatus();
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(LocalDateTime.now());

        // Restore available seats if booking was confirmed
        if (previousStatus == BookingStatus.CONFIRMED) {
            rideService.updateAvailableSeats(
                    booking.getRide().getId(),
                    booking.getSeatsBooked()
            );
        }

        Booking savedBooking = bookingRepository.save(booking);

        // Send notification
        Long notifyUserId = booking.getPassenger().getId().equals(userId)
                ? booking.getRide().getDriver().getId()
                : booking.getPassenger().getId();

        notificationService.createNotification(
                notifyUserId,
                "Booking Cancelled",
                "A booking has been cancelled."
        );

        return savedBooking;
    }

    public Booking getBookingById(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));
    }

    public List<Booking> getBookingsByPassenger(Long passengerId) {
        return bookingRepository.findByPassengerId(passengerId);
    }

    public List<Booking> getBookingsByDriver(Long driverId) {
        return bookingRepository.findByRideDriverId(driverId);
    }

    public List<Booking> getBookingsByRide(Long rideId) {
        return bookingRepository.findByRideId(rideId);
    }
}