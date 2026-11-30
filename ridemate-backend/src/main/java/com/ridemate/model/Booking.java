package com.ridemate.model;

import com.ridemate.model.enums.BookingStatus;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.ArrayList; // Empty list used as the default for old bookings
import java.util.List; // List type for the travellers

@Entity
@Table(name = "bookings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "ride_id", nullable = false)
    private Ride ride;

    @ManyToOne
    @JoinColumn(name = "passenger_id", nullable = false)
    private User passenger;

    @Column(nullable = false)
    private Integer seatsBooked;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus status = BookingStatus.PENDING;

    @Builder.Default
    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime confirmedAt;
    private LocalDateTime cancelledAt;
    private LocalDateTime declinedAt; // When the driver (or the system) declined the request

    // Who is actually travelling: one entry per seat, copied at booking time (name, age, gender).
    // EAGER so the list is always loaded when a booking is sent to the browser.
    @ElementCollection(fetch = FetchType.EAGER) // A list of simple value objects owned by this booking
    @CollectionTable(name = "booking_passengers", joinColumns = @JoinColumn(name = "booking_id")) // Stored in its own table
    @Builder.Default // Keep the empty-list default when using the builder
    private List<PassengerInfo> passengers = new ArrayList<>(); // Bookings made before this feature simply have none
}