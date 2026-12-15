package com.ridemate.service; // Same package as the class under test

import com.ridemate.dto.request.NearbyRideQuery; // The search settings
import com.ridemate.model.Ride; // Entity
import com.ridemate.model.User; // The driver of every test ride
import com.ridemate.model.enums.VehicleType; // CAR / BIKE
import com.ridemate.repository.BookingRepository; // Mocked
import com.ridemate.repository.RideRepository; // Mocked: we decide what the "database" returns
import org.junit.jupiter.api.BeforeEach; // Runs before every test
import org.junit.jupiter.api.Test; // Marks a method as a test
import java.time.LocalDateTime; // Search window
import java.util.ArrayList; // Mutable list
import java.util.List; // Lists
import static org.junit.jupiter.api.Assertions.*; // Assertions
import static org.mockito.ArgumentMatchers.any; // "any argument"
import static org.mockito.Mockito.mock; // Creates a fake collaborator
import static org.mockito.Mockito.when; // Programs a fake's answer

// Tests the distance logic (Haversine trim, destination rules, filters, top-50, ordering) without Spring or a database
class RideServiceNearbyTest {

    // Searcher is standing at Thane station
    private static final double LAT = 19.1860;
    private static final double LNG = 72.9710;

    private RideRepository rideRepository; // Fake database access
    private RideService service; // The real service under test

    @BeforeEach
    void setUp() {
        rideRepository = mock(RideRepository.class);
        service = new RideService(rideRepository, mock(UserService.class), mock(BookingRepository.class),
                mock(NotificationService.class), mock(VehicleService.class)); // Same order as the final fields of RideService
    }

    // Makes the fake database answer every box query with these rides
    private void databaseReturns(List<Ride> rides) {
        when(rideRepository.findOpenRidesInOriginBox(any(), any(), any(), any(), any(), any(), any(), any())).thenReturn(rides);
    }

    private Ride ride(long id, double lat, double lng, Double dropLat, Double dropLng, String destination, VehicleType type) {
        User driver = User.builder().id(100 + id).email("d" + id + "@x.com").firstName("D").lastName("R").build();
        return Ride.builder().id(id).driver(driver).origin("Start").destination(destination)
                .originLat(lat).originLng(lng).destinationLat(dropLat).destinationLng(dropLng)
                .vehicleType(type).availableSeats(3).totalSeats(3).pricePerSeat(100.0)
                .departureTime(LocalDateTime.now().plusHours(2)).build();
    }

    private NearbyRideQuery query(Double dropLat, Double dropLng, String dropText, Double radius, VehicleType type) {
        return new NearbyRideQuery(LAT, LNG, dropLat, dropLng, dropText, radius,
                LocalDateTime.now(), LocalDateTime.now().plusDays(1), 1, type, null, 1L);
    }

    @Test
    void returnsRidesInsideTheCircleNearestFirstAndDropsTheRest() {
        Ride veryNear = ride(1, 19.1865, 72.9715, null, null, "X", VehicleType.CAR); // About 70 m away
        Ride near = ride(2, 19.1726, 72.9564, null, null, "X", VehicleType.CAR); // Mulund, about 2.1 km
        Ride corner = ride(3, LAT + 0.0445, LNG + 0.0470, null, null, "X", VehicleType.CAR); // Inside the 5 km rectangle, about 7 km away
        Ride far = ride(4, 18.5204, 73.8567, null, null, "X", VehicleType.CAR); // Pune
        databaseReturns(new ArrayList<>(List.of(near, far, corner, veryNear))); // Deliberately unsorted

        List<Ride> result = service.searchNearby(query(null, null, "", 5.0, null));

        assertEquals(List.of(1L, 2L), result.stream().map(Ride::getId).toList()); // Corner and far are gone; nearest first
        assertTrue(result.get(0).getPickupDistanceKm() < 0.2); // Distance is attached for the screen
        assertEquals(2.1, result.get(1).getPickupDistanceKm(), 0.1); // Rounded to one decimal
    }

    @Test
    void pinnedDestinationMustBeCloseButTextIsTheFallback() {
        double puneLat = 18.5204; // Searcher wants Pune
        double puneLng = 73.8567;
        Ride toPuneStation = ride(1, LAT, LNG, 18.5289, 73.8744, "Pune Station", VehicleType.CAR); // About 2 km from the pinned drop: match
        Ride toNashik = ride(2, LAT, LNG, 19.9975, 73.7898, "Nashik", VehicleType.CAR); // Pinned far away: no match
        Ride textOnlyPune = ride(3, LAT, LNG, null, null, "Pune Camp", VehicleType.CAR); // No drop coordinates, name contains "pune": match
        Ride textOnlyNashik = ride(4, LAT, LNG, null, null, "Nashik Road", VehicleType.CAR); // No drop coordinates, different name: no match
        databaseReturns(new ArrayList<>(List.of(toPuneStation, toNashik, textOnlyPune, textOnlyNashik)));

        List<Ride> result = service.searchNearby(query(puneLat, puneLng, "pune", 5.0, null));

        assertEquals(List.of(1L, 3L), result.stream().map(Ride::getId).sorted().toList());
    }

    @Test
    void vehicleFilterIsApplied() {
        databaseReturns(new ArrayList<>(List.of(
                ride(1, LAT, LNG, null, null, "X", VehicleType.CAR),
                ride(2, LAT, LNG, null, null, "X", VehicleType.BIKE))));

        List<Ride> bikes = service.searchNearby(query(null, null, "", 5.0, VehicleType.BIKE));

        assertEquals(List.of(2L), bikes.stream().map(Ride::getId).toList());
    }

    @Test
    void keepsOnlyTheFiftyNearestRides() {
        List<Ride> sixty = new ArrayList<>();
        for (int i = 0; i < 60; i++) {
            sixty.add(ride(i + 1, LAT + i * 0.0005, LNG, null, null, "X", VehicleType.CAR)); // Each about 55 m further north
        }
        databaseReturns(sixty);

        List<Ride> result = service.searchNearby(query(null, null, "", 5.0, null));

        assertEquals(50, result.size()); // Capped
        assertEquals(1L, result.get(0).getId()); // Nearest first
        assertEquals(50L, result.get(49).getId()); // The 10 farthest were dropped
    }

    @Test
    void rejectsAnInvalidPickupPoint() {
        NearbyRideQuery bad = new NearbyRideQuery(95.0, LNG, null, null, "", 5.0,
                LocalDateTime.now(), LocalDateTime.now().plusDays(1), 1, null, null, 1L); // Latitude 95 does not exist
        assertThrows(RuntimeException.class, () -> service.searchNearby(bad));
    }

    @Test
    void rejectsAHalfFilledDropPoint() {
        NearbyRideQuery bad = new NearbyRideQuery(LAT, LNG, 18.5, null, "", 5.0,
                LocalDateTime.now(), LocalDateTime.now().plusDays(1), 1, null, null, 1L); // Latitude without longitude
        assertThrows(RuntimeException.class, () -> service.searchNearby(bad));
    }
}
