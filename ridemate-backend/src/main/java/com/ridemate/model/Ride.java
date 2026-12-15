package com.ridemate.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.ridemate.model.enums.VehicleType;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "rides")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Ride {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "driver_id", nullable = false)
    private User driver;

    @Column(nullable = false)
    private String origin;

    @Column(nullable = false)
    private String destination;

    // Geolocation coordinates for mapping
    private Double originLat;
    private Double originLng;
    private Double destinationLat;
    private Double destinationLng;

    // NOT stored in the database. Filled only by a nearby search: straight-line km from the passenger's
    // pickup point to this ride's start. Sent to the screen as "pickupDistanceKm".
    @Transient
    private Double pickupDistanceKm;

    @Column(nullable = false)
    private LocalDateTime departureTime;

    // When the trip is expected to end; used to detect overlapping commitments (nullable so older rides still load)
    private LocalDateTime arrivalTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VehicleType vehicleType;

    @Column(nullable = false)
    private Integer availableSeats;

    @Column(nullable = false)
    private Integer totalSeats;

    @Column(nullable = false)
    private Double pricePerSeat;

    private String vehicleModel;
    private String vehicleNumber;
    private String vehicleColor; // Body colour from a fixed list (e.g. "White"); empty on older rides

    // Air conditioning during this ride: true = on, false = off, null = the driver did not say
    private Boolean acOn;

    // True when the driver does not allow smoking in the vehicle
    @Builder.Default
    @Column(nullable = false)
    private Boolean noSmoking = false;

    // True when at most two passengers share the back seat (cars only), so the ride stays comfortable
    @Builder.Default
    @Column(nullable = false)
    private Boolean maxTwoInBack = false;
    private String additionalInfo;

    // Distance and duration
    private Double distance;  // in km
    private Integer duration;  // in minutes

    // Ride preferences. These three are genuinely used — RideRepository's filtered
    // search query binds each one as a parameter.
    @Builder.Default
    @Column(nullable = false)
    private Boolean womenOnly = false;

    @Builder.Default
    @Column(nullable = false)
    private Boolean petFriendly = false;

    @Builder.Default
    @Column(nullable = false)
    private Boolean luggageAllowed = true;

    @Builder.Default
    @Column(nullable = false)
    private Boolean isActive = true;

    @Builder.Default
    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @JsonIgnore
    @OneToMany(mappedBy = "ride", cascade = CascadeType.ALL)
    private List<Booking> bookings;

    // Helper method to check if ride is full
    public boolean isFull() {
        return availableSeats <= 0;
    }
}