package com.ridemate.geo; // All location maths lives in this one package

import java.util.ArrayList; // Resizable list for the answer
import java.util.Collection; // Anything we can loop over
import java.util.Comparator; // Describes how to order two items
import java.util.List; // Ordered result
import java.util.PriorityQueue; // Heap: always gives quick access to its "top" item
import java.util.function.ToDoubleFunction; // Turns an item into its distance

// Picks the k nearest items without sorting everything: O(n log k) instead of O(n log n).
public final class NearestSelector {

    private NearestSelector() { // Never instantiated
    }

    // An item together with its distance, so each distance is measured only once
    private record Entry<T>(T item, double distanceKm) {
    }

    // Returns at most k items with the smallest distance, nearest first
    public static <T> List<T> kNearest(Collection<T> items, ToDoubleFunction<T> distanceKm, int k) {
        if (k < 1) { // Asking for zero results makes no sense
            throw new IllegalArgumentException("k must be at least 1");
        }
        // MAX-heap: the FARTHEST of the best-k-so-far sits on top, ready to be thrown out
        PriorityQueue<Entry<T>> heap = new PriorityQueue<>(
                Math.max(1, Math.min(k, items.size())), // Initial capacity: never bigger than needed
                Comparator.comparingDouble((Entry<T> e) -> e.distanceKm()).reversed()); // Larger distance = higher priority
        for (T item : items) { // Look at every candidate exactly once
            double d = distanceKm.applyAsDouble(item); // Measure it
            if (heap.size() < k) { // Still room: keep it
                heap.add(new Entry<>(item, d));
            } else if (d < heap.peek().distanceKm()) { // Closer than the current worst keeper
                heap.poll(); // Throw the farthest out
                heap.add(new Entry<>(item, d)); // Keep the closer one
            }
        }
        List<Entry<T>> kept = new ArrayList<>(heap); // The heap is not sorted, so copy it out...
        kept.sort(Comparator.comparingDouble((Entry<T> e) -> e.distanceKm())); // ...and sort just these k, nearest first
        List<T> result = new ArrayList<>(kept.size()); // Unwrap back to plain items
        for (Entry<T> entry : kept) {
            result.add(entry.item());
        }
        return result;
    }
}
