package com.ridemate.repository; // Same package as the other repositories

import com.ridemate.model.SavedVehicle; // The entity this repository stores
import org.springframework.data.jpa.repository.JpaRepository; // Gives save, findById, delete, ... for free
import org.springframework.stereotype.Repository; // Lets Spring find this interface
import java.util.List; // Result type

@Repository // Spring creates the implementation automatically
public interface SavedVehicleRepository extends JpaRepository<SavedVehicle, Long> {
    // All vehicles saved by one user (the service puts the most recently used first)
    List<SavedVehicle> findByOwnerId(Long ownerId);
}
