package com.ridemate.service;

import com.ridemate.dto.request.RideRequest;
import com.ridemate.model.Ride;
import com.ridemate.model.User;
import com.ridemate.model.enums.VehicleType;
import com.ridemate.repository.RideRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RideService {

    private final RideRepository rideRepository;
    private final UserService userService;

    public Ride createRide(Long driverId, RideRequest request) {
        validateTripWindow(request.getDepartureTime(), request.getArrivalTime()); // Reject a missing or backwards time window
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

    public Ride updateRide(Long id, RideRequest request) {
        validateTripWindow(request.getDepartureTime(), request.getArrivalTime()); // Same time-window rule on edit
        Ride ride = getRideById(id);

        ride.setOrigin(request.getOrigin());
        ride.setDestination(request.getDestination());
        ride.setDepartureTime(request.getDepartureTime());
        ride.setArrivalTime(request.getArrivalTime()); // Keep the end time in sync when the driver edits
        ride.setVehicleType(request.getVehicleType());
        ride.setPricePerSeat(request.getPricePerSeat());
        ride.setVehicleModel(request.getVehicleModel());
        ride.setVehicleNumber(request.getVehicleNumber());
        ride.setAdditionalInfo(request.getAdditionalInfo());

        return rideRepository.save(ride);
    }

    public void deleteRide(Long id) {
        Ride ride = getRideById(id);
        ride.setIsActive(false);
        rideRepository.save(ride);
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