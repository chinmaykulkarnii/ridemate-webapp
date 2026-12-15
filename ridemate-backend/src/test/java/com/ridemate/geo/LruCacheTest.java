package com.ridemate.geo; // Tests live in the same package as the class they check

import org.junit.jupiter.api.Test; // Marks a method as a test
import java.util.concurrent.atomic.AtomicInteger; // Counter usable inside lambdas
import static org.junit.jupiter.api.Assertions.*; // Assertions

class LruCacheTest {

    @Test
    void evictsTheLeastRecentlyUsedEntry() {
        LruCache<String, Integer> cache = new LruCache<>(2); // Room for two entries
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a"); // Touch "a": now "b" is the least recently used
        cache.put("c", 3); // Over capacity: "b" must go
        assertNull(cache.get("b"));
        assertEquals(1, cache.get("a"));
        assertEquals(3, cache.get("c"));
        assertEquals(2, cache.size());
    }

    @Test
    void getOrComputeRunsTheLoaderOnlyOnce() {
        LruCache<String, String> cache = new LruCache<>(10);
        AtomicInteger loads = new AtomicInteger(); // How many times the slow work ran
        assertEquals("v", cache.getOrCompute("k", () -> { loads.incrementAndGet(); return "v"; }));
        assertEquals("v", cache.getOrCompute("k", () -> { loads.incrementAndGet(); return "v"; }));
        assertEquals(1, loads.get()); // Second call came from the cache
    }

    @Test
    void rejectsACapacityBelowOne() {
        assertThrows(IllegalArgumentException.class, () -> new LruCache<String, String>(0));
    }
}
