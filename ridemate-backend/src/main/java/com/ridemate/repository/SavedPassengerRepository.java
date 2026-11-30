package com.ridemate.repository; // Same package as the other repositories

import com.ridemate.model.SavedPassenger; // The entity this repository stores
import org.springframework.data.jpa.repository.JpaRepository; // Gives save, findById, delete, ... for free
import org.springframework.stereotype.Repository; // Lets Spring find this interface
import java.util.List; // Result type

@Repository // Spring creates the implementation automatically
public interface SavedPassengerRepository extends JpaRepository<SavedPassenger, Long> {
    // All passengers saved by one user, oldest first (so the account holder usually comes first)
    List<SavedPassenger> findByOwnerIdOrderByIdAsc(Long ownerId);
}
