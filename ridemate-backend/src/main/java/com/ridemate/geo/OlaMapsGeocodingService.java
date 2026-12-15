package com.ridemate.geo; // The only class that knows Ola Maps exists

import com.fasterxml.jackson.databind.JsonNode; // Lenient JSON tree: tolerates fields we do not use
import org.springframework.beans.factory.annotation.Qualifier; // Picks the RestClient bean made for Ola
import org.springframework.beans.factory.annotation.Value; // Reads the API key from configuration
import org.springframework.stereotype.Service; // Makes Spring create one shared instance
import org.springframework.web.client.RestClient; // Spring's modern HTTP client
import org.springframework.web.client.RestClientException; // Network problems and timeouts
import org.springframework.web.client.RestClientResponseException; // HTTP 4xx / 5xx answers
import org.springframework.web.util.UriBuilder; // Builds the request URL safely
import java.net.URI; // The finished URL
import java.util.ArrayList; // Resizable list of suggestions
import java.util.HashMap; // Template variable values
import java.util.LinkedHashMap; // Keeps query parameters in a stable order
import java.util.List; // Suggestions
import java.util.Locale; // Locale-proof lower-casing and number formatting
import java.util.Map; // Query parameters
import java.util.UUID; // Random request id for tracing

// Ola Maps implementation of GeocodingService. Swap this class to change provider.
@Service
public class OlaMapsGeocodingService implements GeocodingService {

    // Endpoint paths are constants so a provider-side change is a one-line fix
    static final String AUTOCOMPLETE_PATH = "/places/v1/autocomplete";
    static final String DETAILS_PATH = "/places/v1/details";
    static final String REVERSE_PATH = "/places/v1/reverse-geocode";

    private static final int MIN_QUERY_LENGTH = 3; // Do not call the API for one or two letters
    private static final int MAX_SUGGESTIONS = 6; // A dropdown longer than this is just noise
    private static final int CACHE_SIZE = 500; // Remember the 500 most recent answers of each kind

    private final RestClient client; // Already knows Ola's base URL and timeouts
    private final String apiKey; // Secret: comes from the OLA_MAPS_API_KEY environment variable, never from code

    // Separate caches, because the keys mean different things
    private final LruCache<String, List<Place>> autocompleteCache = new LruCache<>(CACHE_SIZE);
    private final LruCache<String, Place> detailsCache = new LruCache<>(CACHE_SIZE);
    private final LruCache<String, Place> reverseCache = new LruCache<>(CACHE_SIZE);

    public OlaMapsGeocodingService(@Qualifier("olaRestClient") RestClient client,
                                   @Value("${ola.maps.api-key:}") String apiKey) { // Empty when not configured
        this.client = client;
        this.apiKey = apiKey;
    }

    @Override
    public List<Place> autocomplete(String query) {
        String q = query == null ? "" : query.trim(); // Tolerate null and stray spaces
        if (q.length() < MIN_QUERY_LENGTH) { // Too short to be useful (and free to answer)
            return List.of();
        }
        requireKey(); // Fail early with a clear message when no key is set
        return autocompleteCache.getOrCompute(q.toLowerCase(Locale.ROOT), () -> fetchAutocomplete(q)); // Same text = no API call
    }

    @Override
    public Place details(String placeId) {
        if (placeId == null || placeId.isBlank()) { // We cannot look up nothing
            throw new IllegalArgumentException("placeId is required");
        }
        requireKey();
        return detailsCache.getOrCompute(placeId, () -> fetchDetails(placeId));
    }

    @Override
    public Place reverse(double lat, double lng) {
        if (!GeoUtils.isValidCoordinate(lat, lng)) { // Reject impossible coordinates before spending an API call
            throw new IllegalArgumentException("Latitude or longitude is out of range");
        }
        requireKey();
        String latLng = String.format(Locale.ROOT, "%.5f,%.5f", lat, lng); // 5 decimals is about 1 metre; also the cache key
        return reverseCache.getOrCompute(latLng, () -> fetchReverse(lat, lng, latLng));
    }

    // ---------- Calls to Ola ----------

    private List<Place> fetchAutocomplete(String q) {
        JsonNode root = get(AUTOCOMPLETE_PATH, Map.of("input", q)); // GET /places/v1/autocomplete?input=...
        List<Place> places = new ArrayList<>();
        for (JsonNode prediction : root.path("predictions")) { // Each suggestion
            String placeId = text(prediction, "place_id");
            String description = text(prediction, "description"); // Full line, e.g. "Koramangala, Bengaluru, Karnataka"
            String main = text(prediction.path("structured_formatting"), "main_text"); // Short headline, when Ola sends it
            if (placeId == null && description == null) { // Nothing usable in this entry
                continue;
            }
            double[] point = findLatLng(prediction); // Some responses include coordinates, some do not
            places.add(new Place(placeId,
                    main != null ? main : description, // Headline
                    description != null ? description : main, // Full address line
                    point == null ? null : point[0], // lat, or null until details() is called
                    point == null ? null : point[1])); // lng
            if (places.size() >= MAX_SUGGESTIONS) { // Enough for the dropdown
                break;
            }
        }
        return List.copyOf(places); // Immutable, safe to share through the cache
    }

    private Place fetchDetails(String placeId) {
        JsonNode root = get(DETAILS_PATH, Map.of("place_id", placeId)); // GET /places/v1/details?place_id=...
        JsonNode result = root.has("result") ? root.path("result") : root.path("results").path(0); // Shape differs between endpoints
        double[] point = findLatLng(root); // Look for geometry.location anywhere sensible
        if (point == null) { // Without coordinates the place is useless to us
            throw new GeocodingUnavailableException("The map provider returned no coordinates for that place");
        }
        String name = text(result, "name");
        String address = firstNonNull(text(result, "formatted_address"), text(result, "description"), name);
        return new Place(placeId, name != null ? name : address, address, point[0], point[1]);
    }

    private Place fetchReverse(double lat, double lng, String latLng) {
        JsonNode root = get(REVERSE_PATH, Map.of("latlng", latLng)); // GET /places/v1/reverse-geocode?latlng=lat,lng
        JsonNode first = root.path("results").path(0); // The best match comes first
        String address = text(first, "formatted_address");
        // Coordinates stay EXACTLY where the user pointed, not where the nearest building is
        return new Place(text(first, "place_id"), firstNonNull(text(first, "name"), address), address, lat, lng);
    }

    // One GET request to Ola. Values travel as URI template variables, so characters like & + { } are encoded safely.
    private JsonNode get(String path, Map<String, String> params) {
        Map<String, String> query = new LinkedHashMap<>(params); // Our parameters, then the key last
        query.put("api_key", apiKey);
        try {
            JsonNode body = client.get()
                    .uri(uriBuilder -> buildUri(uriBuilder, path, query)) // Build the URL
                    .header("X-Request-Id", UUID.randomUUID().toString()) // Lets Ola support trace one request
                    .retrieve() // Send it; 4xx/5xx become exceptions
                    .body(JsonNode.class); // Parse the JSON
            if (body == null) { // Empty answer
                throw new GeocodingUnavailableException("The map provider returned an empty response");
            }
            String status = body.path("status").asText(""); // Ola reports its own status, e.g. "ok"
            boolean okStatus = status.isEmpty() || status.equalsIgnoreCase("ok") || status.equalsIgnoreCase("zero_results");
            boolean hasData = body.has("predictions") || body.has("results") || body.has("result"); // Lenient: data beats status text
            if (!okStatus && !hasData) {
                throw new GeocodingUnavailableException("The map provider answered with status " + status);
            }
            return body;
        } catch (RestClientResponseException e) { // Provider said no (bad key, quota, server error)
            throw new GeocodingUnavailableException("The map provider rejected the request (HTTP " + e.getStatusCode().value() + ")");
        } catch (RestClientException e) { // Could not connect, or timed out
            throw new GeocodingUnavailableException("The map provider could not be reached");
        }
        // NOTE: the original exception is deliberately NOT chained: its message contains the URL, which holds the API key.
    }

    // Adds /path?name={v0}&name2={v1}... and fills the placeholders from a map
    private static URI buildUri(UriBuilder builder, String path, Map<String, String> query) {
        builder.path(path); // e.g. /places/v1/autocomplete
        Map<String, String> variables = new HashMap<>(); // Placeholder name -> real value
        int i = 0; // Counter that gives each placeholder a unique name
        for (Map.Entry<String, String> entry : query.entrySet()) {
            String variable = "v" + i++; // v0, v1, v2...
            builder.queryParam(entry.getKey(), "{" + variable + "}"); // ?input={v0}
            variables.put(variable, entry.getValue()); // v0 -> "Koramangala"
        }
        return builder.build(variables); // Values are percent-encoded here
    }

    private void requireKey() {
        if (apiKey == null || apiKey.isBlank()) { // The most common first-run problem
            throw new GeocodingUnavailableException(
                    "Location search is not configured yet. Set the OLA_MAPS_API_KEY environment variable and restart the backend.");
        }
    }

    // ---------- Small JSON helpers ----------

    // Trimmed text of a field, or null when missing/blank
    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field); // path() never returns Java null
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String s = value.asText("").trim();
        return s.isEmpty() ? null : s;
    }

    // First argument that is not null (null if all are)
    private static String firstNonNull(String... values) {
        for (String value : values) {
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    // Looks for {lat, lng} in the places Ola/Google-style APIs put them. Returns {lat, lng} or null.
    private static double[] findLatLng(JsonNode node) {
        JsonNode[] candidates = {
                node.path("geometry").path("location"), // prediction.geometry.location
                node.path("result").path("geometry").path("location"), // details: result.geometry.location
                node.path("results").path(0).path("geometry").path("location"), // results[0].geometry.location
                node.path("location"), // plain location object
                node // or lat/lng directly on the node
        };
        for (JsonNode candidate : candidates) {
            if (candidate.hasNonNull("lat") && candidate.hasNonNull("lng")) {
                double lat = candidate.get("lat").asDouble(Double.NaN); // NaN if not a number
                double lng = candidate.get("lng").asDouble(Double.NaN);
                if (GeoUtils.isValidCoordinate(lat, lng)) { // Ignore nonsense values
                    return new double[]{lat, lng};
                }
            }
        }
        return null; // Not found
    }
}
