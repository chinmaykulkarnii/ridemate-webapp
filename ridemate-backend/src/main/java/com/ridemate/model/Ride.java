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