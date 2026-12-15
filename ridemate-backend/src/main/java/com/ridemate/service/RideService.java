package com.ridemate.service;

import com.ridemate.dto.request.NearbyRideQuery; // Bundle of "rides near my pickup point" search settings
import com.ridemate.dto.request.RideRequest;
import com.ridemate.geo.BoundingBox; // Rectangle around the pickup point
import com.ridemate.geo.GeoUtils; // Haversine distance and coordinate checks
import com.ridemate.geo.NearestSelector; // Keeps only the k nearest rides
import com.ridemate.dto.request.VehicleRequest; // Cleaned vehicle details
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
import java.util.ArrayList; // Resizable list for matching rides
import java.util.List;
import java.util.Locale; // Locale-proof lower-casing for text comparison
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RideService {

    private final RideRepository rideRepository;
    private final UserService userService;
    private final BookingRepository bookingRepository; // Used to find and cancel a ride's bookings
    private final NotificationService notificationService; // Used to notify passengers
    private final VehicleService vehicleService; // Remembers the driver's vehicles

    @Transactional // The ride and the remembered vehicle are saved together or not at all
    public Ride createRide(Long driverId, RideRequest request) {
        String origin = cleanPlace(request.getOrigin(), "Origin"); // Trimmed, required
        String destination = cleanPlace(request.getDestination(), "Destination"); // Trimmed, required
        if (origin.equalsIgnoreCase(destination)) { // A trip must go somewhere
            throw new RuntimeException("Origin and destination must be different"); // Becomes HTTP 400
        }
        validateTripWindow(request.getDepartureTime(), request.getArrivalTime()); // Reject a missing, past or backwards time window
        validateCoordinates(request.getOriginLat(), request.getOriginLng(), "Starting point"); // Optional, but never half-filled or out of range
        validateCoordinates(request.getDestinationLat(), request.getDestinationLng(), "Destination point"); // Same rule for the drop point
        VehicleRequest vehicle = VehicleService.validate(new VehicleRequest( // Clean and check the vehicle details
                request.getVehicleType(), request.getVehicleModel(), request.getVehicleNumber(), request.getVehicleColor()));
        validateSeatLimit(vehicle.getVehicleType(), request.getTotalSeats()); // Reject too many seats for this vehicle
        validatePrice(request.getPricePerSeat()); // Reject a missing or silly price
        String notes = request.getAdditionalInfo() == null ? null : request.getAdditionalInfo().trim(); // Driver's own notes
        if (notes != null && notes.length() > 255) { // The database column holds 255 characters
            throw new RuntimeException("Notes can be at most 255 characters"); // Becomes HTTP 400
        }
        User driver = userService.getUserById(driverId);

        Ride ride = Ride.builder()
                .driver(driver)
                .origin(origin) // Cleaned place names
                .destination(destination)
                .originLat(request.getOriginLat()) // Exact map points (null when the driver only typed a name)
                .originLng(request.getOriginLng())
                .destinationLat(request.getDestinationLat())
                .destinationLng(request.getDestinationLng())
                .departureTime(request.getDepartureTime())
                .arrivalTime(request.getArrivalTime()) // Store the end time the driver entered
                .vehicleType(vehicle.getVehicleType()) // Checked vehicle details
                .totalSeats(request.getTotalSeats())
                .availableSeats(request.getTotalSeats())
                .pricePerSeat(request.getPricePerSeat())
                .vehicleModel(vehicle.getModel())
                .vehicleNumber(vehicle.getNumber()) // Stored without spaces, e.g. MH12AB1234
                .vehicleColor(vehicle.getColor())
                .additionalInfo(notes == null || notes.isEmpty() ? null : notes) // Empty notes are not stored
                .womenOnly(Boolean.TRUE.equals(request.getWomenOnly())) // Only true when ticked
                .acOn(request.getAcOn()) // true, false or null (not specified)
                .noSmoking(Boolean.TRUE.equals(request.getNoSmoking())) // Only true when ticked
                .maxTwoInBack(vehicle.getVehicleType() == VehicleType.CAR && Boolean.TRUE.equals(request.getMaxTwoInBack())) // Only meaningful for cars with a back seat
                .build();

        Ride saved = rideRepository.save(ride); // Insert the ride
        vehicleService.rememberForRide(driverId, vehicle, request.getSavedVehicleId(), Boolean.TRUE.equals(request.getSaveVehicle())); // Remember the vehicle for next time
        return saved;
    }

    public Ride getRideById(Long id) {
        Ride ride = rideRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Ride not found"));
        userService.attachCompletedRides(List.of(ride.getDriver())); // Lets the screen decide "New driver"
        return ride;
    }

    public List<Ride> getRidesByDriver(Long driverId) {
        return withDriverStats(rideRepository.findByDriverId(driverId));
    }

    // Adds each driver's completed-rides count to a list of rides before it leaves the service
    private List<Ride> withDriverStats(List<Ride> rides) {
        userService.attachCompletedRides(rides.stream().map(Ride::getDriver).collect(Collectors.toList()));
        return rides;
    }

    public List<Ride> searchRides(String origin, String destination,
                                  LocalDateTime departureTime, LocalDateTime endTime, Integer seatsRequired,
                                  Long searcherId) { // searcherId = logged-in user, whose own rides are hidden
        return withDriverStats(rideRepository.searchRides(origin, destination, departureTime, endTime, seatsRequired, searcherId)); // endTime = end of the chosen day
    }

    public List<Ride> searchRidesWithFilters(String origin, String destination,
                                             LocalDateTime departureTime, LocalDateTime endTime, Integer seatsRequired,
                                             VehicleType vehicleType, Double maxPrice,
                                             Long searcherId) { // searcherId = logged-in user, whose own rides are hidden
        return withDriverStats(rideRepository.searchRidesWithFilters(origin, destination,
                departureTime, endTime, seatsRequired, vehicleType, maxPrice, searcherId)); // endTime = end of the chosen day
    }

    // ---------- Search by distance ("rides starting near my pickup point") ----------

    private static final double DEFAULT_RADIUS_KM = 5.0; // Used when the screen does not say
    private static final double MIN_RADIUS_KM = 0.5; // Smaller than this is just GPS noise
    private static final double MAX_RADIUS_KM = 50.0; // Keeps the database rectangle reasonable
    private static final double MIN_DROP_RADIUS_KM = 10.0; // Drop points are matched more loosely than pickups
    private static final int MAX_NEARBY_RESULTS = 50; // A passenger never scrolls past this many

    // Steps: 1) database returns rides inside a rectangle  2) Haversine trims the corners to a true circle
    //        3) a heap keeps the nearest 50  4) nearest pickup comes first
    public List<Ride> searchNearby(NearbyRideQuery q) {
        if (!GeoUtils.isValidCoordinate(q.originLat(), q.originLng())) { // Missing or impossible pickup point
            throw new RuntimeException("Pickup location is invalid"); // Becomes HTTP 400
        }
        boolean dropGiven = q.destinationLat() != null || q.destinationLng() != null; // Did the passenger pin a drop point?
        if (dropGiven && !GeoUtils.isValidCoordinate(q.destinationLat(), q.destinationLng())) { // Half-filled or impossible
            throw new RuntimeException("Drop location is invalid"); // Becomes HTTP 400
        }
        double radius = q.radiusKm() == null ? DEFAULT_RADIUS_KM
                : Math.min(Math.max(q.radiusKm(), MIN_RADIUS_KM), MAX_RADIUS_KM); // Clamp to a sensible range

        BoundingBox box = GeoUtils.boundingBox(q.originLat(), q.originLng(), radius); // Rectangle around the pickup point
        List<Ride> inBox = rideRepository.findOpenRidesInOriginBox( // Step 1: cheap range query in the database
                box.minLat(), box.maxLat(), box.minLng(), box.maxLng(),
                q.from(), q.to(), q.seatsRequired(), q.searcherId());

        List<Ride> candidates = new ArrayList<>(); // Rides that really are within the radius
        for (Ride ride : inBox) {
            double km = GeoUtils.haversineKm(q.originLat(), q.originLng(), ride.getOriginLat(), ride.getOriginLng()); // Step 2: exact distance
            if (km > radius) { // In a corner of the rectangle but outside the circle
                continue;
            }
            if (!matchesOtherFilters(ride, q, radius)) { // Vehicle, price and destination checks
                continue;
            }
            ride.setPickupDistanceKm(km); // Remember it; also used for sorting below
            candidates.add(ride);
        }

        List<Ride> nearest = NearestSelector.kNearest(candidates, Ride::getPickupDistanceKm, MAX_NEARBY_RESULTS); // Steps 3 and 4
        for (Ride ride : nearest) {
            ride.setPickupDistanceKm(Math.round(ride.getPickupDistanceKm() * 10) / 10.0); // Show one decimal, e.g. 1.2 km
        }
        return withDriverStats(nearest); // Same driver details as every other search
    }

    // Vehicle, price and destination rules for a nearby search
    private boolean matchesOtherFilters(Ride ride, NearbyRideQuery q, double pickupRadiusKm) {
        if (q.vehicleType() != null && ride.getVehicleType() != q.vehicleType()) { // Passenger wants a specific vehicle
            return false;
        }
        if (q.maxPrice() != null && ride.getPricePerSeat() > q.maxPrice()) { // Too expensive
            return false;
        }
        boolean bothPinned = q.destinationLat() != null && ride.getDestinationLat() != null && ride.getDestinationLng() != null;
        if (bothPinned) { // Both sides have a map point: compare distance
            double dropRadius = Math.max(pickupRadiusKm, MIN_DROP_RADIUS_KM); // Looser than the pickup radius
            return GeoUtils.haversineKm(q.destinationLat(), q.destinationLng(),
                    ride.getDestinationLat(), ride.getDestinationLng()) <= dropRadius;
        }
        String wanted = q.destinationText() == null ? "" : q.destinationText().trim().toLowerCase(Locale.ROOT); // Fall back to the typed name
        return wanted.isEmpty() || ride.getDestination().toLowerCase(Locale.ROOT).contains(wanted); // Same idea as the older text search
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
        if (departureTime == null) { // Driver left the start time empty
            throw new RuntimeException("Departure time is required"); // Becomes HTTP 400
        }
        if (departureTime.isBefore(LocalDateTime.now())) { // A ride cannot start in the past
            throw new RuntimeException("Departure time must be in the future"); // Becomes HTTP 400
        }
        if (arrivalTime == null) { // Driver left the end time empty
            throw new RuntimeException("Arrival time is required"); // Becomes HTTP 400 via GlobalExceptionHandler
        }
        if (departureTime == null || !arrivalTime.isAfter(departureTime)) { // End must be strictly after start
            throw new RuntimeException("Arrival time must be after departure time"); // Becomes HTTP 400
        }
    }

    // Coordinates are optional, but if one is sent the pair must be complete and on the map
    private void validateCoordinates(Double lat, Double lng, String label) {
        if (lat == null && lng == null) { // Driver only typed a name: allowed
            return;
        }
        if (!GeoUtils.isValidCoordinate(lat, lng)) { // One missing, or outside -90..90 / -180..180
            throw new RuntimeException(label + " location is invalid"); // Becomes HTTP 400
        }
    }

    // Trims a place name and makes sure something was entered
    private String cleanPlace(String value, String label) {
        String clean = value == null ? "" : value.trim().replaceAll("\\s+", " "); // Trim and collapse spaces
        if (clean.isEmpty() || clean.length() > 100) { // Required, and short enough for the column
            throw new RuntimeException(label + " is required (up to 100 characters)"); // Becomes HTTP 400
        }
        return clean; // Ready to store
    }

    // A price is a whole-rupee style amount between 1 and 99,999 per seat
    private void validatePrice(Double price) {
        if (price == null || price < 1 || price > 99999) { // Missing, free or unreasonable
            throw new RuntimeException("Price per seat must be between 1 and 99999"); // Becomes HTTP 400
        }
    }

    public void updateAvailableSeats(Long rideId, Integer seatsChange) {
        Ride ride = getRideById(rideId);
        ride.setAvailableSeats(ride.getAvailableSeats() + seatsChange);
        rideRepository.save(ride);
    }
}