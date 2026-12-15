package com.ridemate.repository;

import com.ridemate.model.Ride;
import com.ridemate.model.enums.VehicleType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface RideRepository extends JpaRepository<Ride, Long> {
    List<Ride> findByDriverId(Long driverId);
    List<Ride> findByIsActive(Boolean isActive);

    @Query("SELECT r FROM Ride r WHERE r.isActive = true " +
            "AND r.origin LIKE %:origin% " +
            "AND r.destination LIKE %:destination% " +
            "AND r.departureTime >= :departureTime " +
            "AND r.departureTime < :endTime " + // upper limit: before the next day starts
            "AND r.availableSeats >= :seatsRequired " +
            "AND r.driver.id <> :excludeDriverId") // never show the searching user's own rides
    List<Ride> searchRides(@Param("origin") String origin,
                           @Param("destination") String destination,
                           @Param("departureTime") LocalDateTime departureTime,
                           @Param("endTime") LocalDateTime endTime, // end of the chosen day
                           @Param("seatsRequired") Integer seatsRequired,
                           @Param("excludeDriverId") Long excludeDriverId); // id of the user who is searching

    @Query("SELECT r FROM Ride r WHERE r.isActive = true " +
            "AND r.origin LIKE %:origin% " +
            "AND r.destination LIKE %:destination% " +
            "AND r.departureTime >= :departureTime " +
            "AND r.departureTime < :endTime " + // upper limit: before the next day starts
            "AND r.availableSeats >= :seatsRequired " +
            "AND (:vehicleType IS NULL OR r.vehicleType = :vehicleType) " +
            "AND (:maxPrice IS NULL OR r.pricePerSeat <= :maxPrice) " +
            "AND r.driver.id <> :excludeDriverId") // never show the searching user's own rides
    List<Ride> searchRidesWithFilters(@Param("origin") String origin,
                                      @Param("destination") String destination,
                                      @Param("departureTime") LocalDateTime departureTime,
                                      @Param("endTime") LocalDateTime endTime, // end of the chosen day
                                      @Param("seatsRequired") Integer seatsRequired,
                                      @Param("vehicleType") VehicleType vehicleType,
                                      @Param("maxPrice") Double maxPrice,
                                      @Param("excludeDriverId") Long excludeDriverId); // id of the user who is searching

    // Cheap first step of a "near me" search: only rides whose START lies inside a lat/long rectangle.
    // Plain range checks are index-friendly; the exact circle (Haversine) is applied afterwards in RideService.
    // Rides saved without coordinates have NULLs, which never satisfy BETWEEN, so they are skipped automatically.
    @Query("SELECT r FROM Ride r WHERE r.isActive = true " +
            "AND r.originLat BETWEEN :minLat AND :maxLat " + // North-south edges of the box
            "AND r.originLng BETWEEN :minLng AND :maxLng " + // West-east edges of the box
            "AND r.departureTime >= :departureTime " +
            "AND r.departureTime < :endTime " + // upper limit: before the next day starts
            "AND r.availableSeats >= :seatsRequired " +
            "AND r.driver.id <> :excludeDriverId") // never show the searching user's own rides
    List<Ride> findOpenRidesInOriginBox(@Param("minLat") Double minLat,
                                        @Param("maxLat") Double maxLat,
                                        @Param("minLng") Double minLng,
                                        @Param("maxLng") Double maxLng,
                                        @Param("departureTime") LocalDateTime departureTime,
                                        @Param("endTime") LocalDateTime endTime,
                                        @Param("seatsRequired") Integer seatsRequired,
                                        @Param("excludeDriverId") Long excludeDriverId);

    // Advanced filtering — womenOnly / petFriendly / luggageAllowed are the only
    // preference flags retained on the Ride entity, so this query stays valid.
    @Query("SELECT r FROM Ride r WHERE r.isActive = true " +
            "AND (:origin IS NULL OR r.origin LIKE %:origin%) " +
            "AND (:destination IS NULL OR r.destination LIKE %:destination%) " +
            "AND r.departureTime BETWEEN :startTime AND :endTime " +
            "AND r.availableSeats >= :seatsRequired " +
            "AND (:vehicleType IS NULL OR r.vehicleType = :vehicleType) " +
            "AND (:maxPrice IS NULL OR r.pricePerSeat <= :maxPrice) " +
            "AND (:womenOnly IS NULL OR r.womenOnly = :womenOnly) " +
            "AND (:petFriendly IS NULL OR r.petFriendly = :petFriendly) " +
            "AND (:luggageAllowed IS NULL OR r.luggageAllowed = :luggageAllowed)")
    List<Ride> searchRidesAdvanced(
            @Param("origin") String origin,
            @Param("destination") String destination,
            @Param("startTime") LocalDateTime startTime,
            @Param("endTime") LocalDateTime endTime,
            @Param("seatsRequired") Integer seatsRequired,
            @Param("vehicleType") VehicleType vehicleType,
            @Param("maxPrice") Double maxPrice,
            @Param("womenOnly") Boolean womenOnly,
            @Param("petFriendly") Boolean petFriendly,
            @Param("luggageAllowed") Boolean luggageAllowed
    );
}