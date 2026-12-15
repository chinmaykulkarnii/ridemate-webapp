package com.ridemate.geo; // All location maths lives in this one package

import java.util.LinkedHashMap; // Map that remembers the order entries were used
import java.util.Map; // Standard map interface
import java.util.function.Supplier; // "A way to compute the value if it is missing"

// Least-Recently-Used cache: keeps the newest maxEntries answers and drops the one unused the longest.
// Saves paid/limited map API calls when many users type the same place names.
public final class LruCache<K, V> {

    private final Map<K, V> map; // The storage; all access goes through synchronized methods below

    public LruCache(int maxEntries) {
        if (maxEntries < 1) { // A cache that holds nothing is a bug
            throw new IllegalArgumentException("maxEntries must be at least 1");
        }
        this.map = new LinkedHashMap<>(16, 0.75f, true) { // true = order by last ACCESS, not by insertion
            @Override
            protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { // Called after every put
                return size() > maxEntries; // Evict the least recently used entry when too big
            }
        };
    }

    // Returns the cached value, or null when absent
    public synchronized V get(K key) {
        return map.get(key); // A hit also marks the entry as recently used
    }

    // Stores a value, possibly evicting the least recently used entry
    public synchronized void put(K key, V value) {
        map.put(key, value);
    }

    // Number of entries currently held
    public synchronized int size() {
        return map.size();
    }

    // Cached value if present, otherwise compute it, remember it and return it.
    // The slow loader runs OUTSIDE the lock, so one slow network call never blocks other users.
    public V getOrCompute(K key, Supplier<V> loader) {
        V hit = get(key); // Try the cache first
        if (hit != null) {
            return hit;
        }
        V loaded = loader.get(); // Miss: do the real work (an exception here is not cached)
        if (loaded != null) {
            put(key, loaded); // Remember it for next time
        }
        return loaded;
    }
}
