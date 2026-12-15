package com.ridemate.geo; // Tests live in the same package as the class they check

import org.junit.jupiter.api.Test; // Marks a method as a test
import java.util.ArrayList; // Mutable list
import java.util.Collections; // Sorting helpers
import java.util.List; // Lists
import java.util.Random; // Repeatable random numbers
import static org.junit.jupiter.api.Assertions.*; // Assertions

class NearestSelectorTest {

    @Test
    void returnsTheKNearestSortedNearestFirst() {
        List<Integer> nearest = NearestSelector.kNearest(List.of(5, 1, 4, 2, 3), Integer::doubleValue, 3); // The number IS its distance
        assertEquals(List.of(1, 2, 3), nearest);
    }

    @Test
    void returnsEverythingSortedWhenKIsLargerThanTheInput() {
        assertEquals(List.of(1, 2, 3), NearestSelector.kNearest(List.of(3, 1, 2), Integer::doubleValue, 10));
    }

    @Test
    void emptyInputGivesEmptyOutput() {
        assertTrue(NearestSelector.kNearest(List.<Integer>of(), Integer::doubleValue, 5).isEmpty());
    }

    @Test
    void rejectsKBelowOne() {
        assertThrows(IllegalArgumentException.class, () -> NearestSelector.kNearest(List.of(1), Integer::doubleValue, 0));
    }

    @Test
    void matchesAFullSortOnRandomData() {
        Random random = new Random(7); // Fixed seed
        List<Double> values = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            values.add(random.nextDouble() * 100); // 1000 random "distances"
        }
        List<Double> expected = new ArrayList<>(values);
        Collections.sort(expected); // The slow, obvious way
        assertEquals(expected.subList(0, 10), NearestSelector.kNearest(values, Double::doubleValue, 10)); // The heap way must agree
    }
}
