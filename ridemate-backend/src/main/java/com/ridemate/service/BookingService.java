package com.ridemate.service;

import com.ridemate.dto.request.BookingRequest;
import com.ridemate.dto.request.PassengerRequest; // One traveller as sent by the browser
import com.ridemate.model.Booking;
import com.ridemate.model.PassengerInfo; // One validated traveller
import com.ridemate.model.Ride;
import com.ridemate.model.User;
import com.ridemate.model.enums.BookingStatus;
import com.ridemate.model.Gender; // Used for the women-only check
import com.ridemate.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.ArrayList; // Builds the validated traveller list
import java.util.HashSet; // Detects the same traveller listed twice
import java.util.List;
import java.util.Set; // Set type for the duplicate check
import java.util.stream.Collectors; // Collects the drivers of a list of bookings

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

        requireLiveRide(ride); // Ride must be active (not cancelled) and must not have departed yet

        if (ride.getDriver().getId().equals(bookerId)) { // The user is the driver of this very ride
            throw new RuntimeException("You cannot book your own ride"); // Becomes HTTP 400
        }

        Integer seats = request.getSeatsBooked(); // How many seats the passenger wants
        if (seats == null || seats < 1) { // Nothing sensible was asked for
            throw new RuntimeException("Select at least one seat"); // Becomes HTTP 400
        }

        List<PassengerInfo> travellers = buildTravellers(request, seats, ride); // Validated details of everyone travelling

        checkForTimeConflict(bookerId, ride); // Reject if the user is already busy during this ride

        if (ride.getAvailableSeats() < seats) {
            throw new RuntimeException("Not enough available seats");
        }

        Booking booking = Booking.builder()
                .ride(ride)
                .passenger(passenger)
                .seatsBooked(seats)
                .passengers(travellers) // Frozen copy of who is travelling
                .status(BookingStatus.PENDING)
                .build();

        Booking savedBooking = bookingRepository.save(booking);

        // Send notification to driver
        notificationService.createNotification(
                ride.getDriver().getId(),
                "New Booking Request",
                passenger.getFirstName() + " " + passenger.getLastName() +
                        " has requested " + request.getSeatsBooked() + " seat(s) for your ride.",
                "/my-rides?ride=" + ride.getId() // Clicking it opens My Rides focused on this ride
        );

        return savedBooking;
    }

    // Checks that exactly one valid, different traveller was given for every seat
    private List<PassengerInfo> buildTravellers(BookingRequest request, int seats, Ride ride) {
        List<PassengerRequest> given = request.getPassengers(); // What the browser sent
        if (given == null || given.size() != seats) { // One traveller per seat, no more and no less
            throw new RuntimeException("Add the details of each of the " + seats + " passenger(s)"); // Becomes HTTP 400
        }
        List<PassengerInfo> result = new ArrayList<>(); // Cleaned travellers
        Set<String> seen = new HashSet<>(); // Name + age + gender keys already used
        for (PassengerRequest item : given) { // Check each traveller
            PassengerInfo info = PassengerService.validate(item); // Throws a readable message when invalid
            if (Boolean.TRUE.equals(ride.getWomenOnly()) && info.getGender() != Gender.FEMALE) { // Women-only rides take women only
                throw new RuntimeException("This is a women-only ride, so every passenger must be a woman"); // Becomes HTTP 400
            }
            String key = info.getName().toLowerCase() + "|" + info.getAge() + "|" + info.getGender(); // Identity of this traveller
            if (!seen.add(key)) { // Already used on this booking
                throw new RuntimeException(info.getName() + " is listed twice. Each passenger must be different"); // Becomes HTTP 400
            }
            result.add(info); // Keep the cleaned copy
        }
        return result; // Ready to store on the booking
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
        Booking booking = getBookingById(bookingId); // Load the request being accepted

        if (!booking.getRide().getDriver().getId().equals(driverId)) { // Only the ride's own driver may accept
            throw new RuntimeException("Only the driver can confirm this booking"); // Becomes HTTP 400
        }

        if (booking.getStatus() != BookingStatus.PENDING) { // Only an open request can be accepted
            throw new RuntimeException("Booking is not in pending status"); // Becomes HTTP 400
        }

        requireLiveRide(booking.getRide()); // A cancelled or already-departed ride cannot take new passengers

        if (booking.getSeatsBooked() > booking.getRide().getAvailableSeats()) { // Driver may have reduced total seats meanwhile
            throw new RuntimeException("Not enough seats left to confirm this booking"); // Becomes HTTP 400
        }

        booking.setStatus(BookingStatus.CONFIRMED); // Passenger now holds the seats
        booking.setConfirmedAt(LocalDateTime.now()); // Record when it was accepted

        // Update available seats
        rideService.updateAvailableSeats(
                booking.getRide().getId(),
                -booking.getSeatsBooked()
        );

        Booking savedBooking = bookingRepository.save(booking); // Persist the confirmed booking

        // Send notification to passenger
        notificationService.createNotification(
                booking.getPassenger().getId(),
                "Booking Confirmed",
                "Your booking has been confirmed by the driver.",
                "/bookings" // Passenger lands on their bookings list
        );

        declineRequestsThatNoLongerFit(booking.getRide().getId()); // Free seats just changed, so tidy the rest of the queue

        return savedBooking;
    }

    // Driver turns down ONE specific pending request; pending requests hold no seats, so seat counts stay as they are
    @Transactional
    public Booking declineBooking(Long bookingId, Long driverId) {
        Booking booking = getBookingById(bookingId); // Load the request being declined

        if (!booking.getRide().getDriver().getId().equals(driverId)) { // Only the ride's own driver may decline
            throw new RuntimeException("Only the driver can decline this booking"); // Becomes HTTP 400
        }

        if (booking.getStatus() != BookingStatus.PENDING) { // Confirmed or closed bookings are not declined here
            throw new RuntimeException("Only pending requests can be declined"); // Becomes HTTP 400
        }

        return markDeclined(booking, "Your request for the ride from " + booking.getRide().getOrigin()
                + " to " + booking.getRide().getDestination() + " was declined by the driver."); // Save + notify passenger
    }

    // After a seat is taken, any other pending request asking for more seats than remain can never be accepted
    private void declineRequestsThatNoLongerFit(Long rideId) {
        Ride ride = rideService.getRideById(rideId); // Reload the ride to read its latest free-seat count
        int freeSeats = ride.getAvailableSeats(); // Seats still free after the latest accept
        for (Booking other : bookingRepository.findByRideId(rideId)) { // Look at every booking on this ride
            if (other.getStatus() == BookingStatus.PENDING && other.getSeatsBooked() > freeSeats) { // Open request that is now too big
                markDeclined(other, "Your request for the ride from " + ride.getOrigin() + " to " + ride.getDestination()
                        + " was declined because the ride no longer has enough free seats."); // Save + notify passenger
            }
        }
    }

    // Marks a pending booking as declined, saves it and tells the passenger why
    private Booking markDeclined(Booking booking, String reason) {
        booking.setStatus(BookingStatus.DECLINED); // Request is closed
        booking.setDeclinedAt(LocalDateTime.now()); // Record when it was declined
        Booking saved = bookingRepository.save(booking); // Persist the change
        notificationService.createNotification(
                booking.getPassenger().getId(), // The passenger who asked for the seats
                "Booking Declined",
                reason,
                "/bookings" // Passenger lands on their bookings list
        );
        return saved;
    }

    // Shared guard: a ride must still be live (not cancelled, not yet departed) to accept new passengers
    private void requireLiveRide(Ride ride) {
        if (!Boolean.TRUE.equals(ride.getIsActive())) { // Driver cancelled the ride
            throw new RuntimeException("This ride has been cancelled"); // Becomes HTTP 400
        }
        if (ride.getDepartureTime().isBefore(LocalDateTime.now())) { // Trip time has passed
            throw new RuntimeException("This ride has already departed"); // Becomes HTTP 400
        }
    }

    @Transactional
    public Booking cancelBooking(Long bookingId, Long userId) {
        Booking booking = getBookingById(bookingId);

        if (!booking.getPassenger().getId().equals(userId) &&
                !booking.getRide().getDriver().getId().equals(userId)) {
            throw new RuntimeException("Unauthorized to cancel this booking");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.DECLINED) { // Already closed
            throw new RuntimeException("Booking is already " + booking.getStatus().name().toLowerCase()); // "cancelled" or "declined"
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
        boolean cancelledByPassenger = booking.getPassenger().getId().equals(userId); // Who pressed cancel
        Long notifyUserId = cancelledByPassenger
                ? booking.getRide().getDriver().getId() // Passenger cancelled, so tell the driver
                : booking.getPassenger().getId(); // Driver cancelled, so tell the passenger

        notificationService.createNotification(
                notifyUserId,
                "Booking Cancelled",
                "A booking has been cancelled.",
                cancelledByPassenger ? "/my-rides?ride=" + booking.getRide().getId() : "/bookings" // Driver -> My Rides, passenger -> Bookings
        );

        return savedBooking;
    }

    // Same as getBookingById, but only the booking's passenger or the ride's driver may see it (it holds personal details)
    public Booking getBookingForUser(Long bookingId, Long userId) {
        Booking booking = getBookingById(bookingId); // Load it
        boolean isPassenger = booking.getPassenger().getId().equals(userId); // The person who booked
        boolean isDriver = booking.getRide().getDriver().getId().equals(userId); // The ride's driver
        if (!isPassenger && !isDriver) { // Anyone else
            throw new RuntimeException("Booking not found"); // Do not reveal that it exists
        }
        userService.attachCompletedRides(List.of(booking.getRide().getDriver())); // For the driver's "New driver" label
        return booking; // Allowed
    }

    public Booking getBookingById(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));
    }

    public List<Booking> getBookingsByPassenger(Long passengerId) {
        List<Booking> bookings = bookingRepository.findByPassengerId(passengerId);
        userService.attachCompletedRides(bookings.stream().map(b -> b.getRide().getDriver()).collect(Collectors.toList())); // For the driver's "New driver" label
        return bookings;
    }

    public List<Booking> getBookingsByDriver(Long driverId) {
        return bookingRepository.findByRideDriverId(driverId);
    }

    public List<Booking> getBookingsByRide(Long rideId) {
        return bookingRepository.findByRideId(rideId);
    }
}