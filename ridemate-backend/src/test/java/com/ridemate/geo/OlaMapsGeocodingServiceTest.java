package com.ridemate.geo; // Tests live in the same package as the class they check

import org.junit.jupiter.api.BeforeEach; // Runs before every test
import org.junit.jupiter.api.Test; // Marks a method as a test
import org.springframework.http.HttpMethod; // GET
import org.springframework.http.MediaType; // application/json
import org.springframework.test.web.client.MockRestServiceServer; // Fake Ola: no real network is used
import org.springframework.web.client.RestClient; // The HTTP client under test
import java.util.List; // Suggestions
import static org.hamcrest.Matchers.containsString; // Text matcher
import static org.junit.jupiter.api.Assertions.*; // Assertions
import static org.springframework.test.web.client.ExpectedCount.once; // "exactly one request"
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method; // Check the HTTP method
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo; // Check the URL
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError; // Fake HTTP 500
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess; // Fake HTTP 200

// The JSON below follows the response shapes documented for Ola Maps. If a real response differs,
// copy it into a fixture here, make the test fail, then adjust OlaMapsGeocodingService.
class OlaMapsGeocodingServiceTest {

    private MockRestServiceServer server; // The pretend Ola
    private OlaMapsGeocodingService service; // The real adapter, talking to the pretend Ola

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.olamaps.io"); // Same base URL as production
        server = MockRestServiceServer.bindTo(builder).build(); // Intercept every request made by this builder's client
        service = new OlaMapsGeocodingService(builder.build(), "test-key"); // A fake key
    }

    @Test
    void autocompleteParsesSuggestionsWithAndWithoutCoordinates() {
        server.expect(once(), requestTo(containsString("/places/v1/autocomplete?input=Koramangala")))
                .andExpect(method(HttpMethod.GET))
                .andExpect(requestTo(containsString("api_key=test-key"))) // The key travels to Ola, never to the browser
                .andRespond(withSuccess("""
                        {"status":"ok","predictions":[
                          {"description":"Koramangala, Bengaluru, Karnataka, India","place_id":"ola-platform:111",
                           "structured_formatting":{"main_text":"Koramangala","secondary_text":"Bengaluru, Karnataka, India"}},
                          {"description":"Koramangala 4th Block, Bengaluru","place_id":"ola-platform:222",
                           "geometry":{"location":{"lat":12.9352,"lng":77.6245}}}]}
                        """, MediaType.APPLICATION_JSON));

        List<Place> places = service.autocomplete("  Koramangala "); // Stray spaces are trimmed

        assertEquals(2, places.size());
        assertEquals("Koramangala", places.get(0).name()); // Headline from structured_formatting
        assertEquals("Koramangala, Bengaluru, Karnataka, India", places.get(0).address()); // Full line
        assertNull(places.get(0).lat()); // No coordinates yet: details() will provide them
        assertEquals("Koramangala 4th Block, Bengaluru", places.get(1).name()); // Falls back to the description
        assertEquals(12.9352, places.get(1).lat(), 1e-9); // Coordinates parsed when present
        assertEquals(77.6245, places.get(1).lng(), 1e-9);
        server.verify(); // The expected request really happened
    }

    @Test
    void autocompleteEncodesSpecialCharactersInTheQuery() {
        server.expect(once(), requestTo(containsString("input=Tower%20A%20%26%20B")))
                .andRespond(withSuccess("{\"status\":\"ok\",\"predictions\":[]}", MediaType.APPLICATION_JSON));
        assertTrue(service.autocomplete("Tower A & B").isEmpty()); // "&" must not start a new parameter
        server.verify();
    }

    @Test
    void shortQueriesNeverReachTheNetwork() {
        assertTrue(service.autocomplete("ab").isEmpty()); // Two letters: answered locally
        assertTrue(service.autocomplete(null).isEmpty()); // null is tolerated
        server.verify(); // No request was expected, and none happened
    }

    @Test
    void repeatedQueriesAreServedFromTheCache() {
        server.expect(once(), requestTo(containsString("/places/v1/autocomplete")))
                .andRespond(withSuccess("{\"status\":\"ok\",\"predictions\":[{\"description\":\"Powai, Mumbai\",\"place_id\":\"p1\"}]}",
                        MediaType.APPLICATION_JSON));
        assertEquals(1, service.autocomplete("Powai").size()); // First call hits Ola
        assertEquals(1, service.autocomplete("powai ").size()); // Same text, different case/spaces: from the cache
        server.verify(); // Only ONE request in total
    }

    @Test
    void detailsReturnsCoordinates() {
        server.expect(once(), requestTo(containsString("/places/v1/details")))
                .andExpect(requestTo(containsString("place_id=ola-platform%3A333")))
                .andRespond(withSuccess("""
                        {"status":"ok","result":{"name":"Indiranagar Metro","formatted_address":"100 Feet Rd, Indiranagar, Bengaluru",
                         "geometry":{"location":{"lat":12.9783,"lng":77.6408}}}}
                        """, MediaType.APPLICATION_JSON));

        Place place = service.details("ola-platform:333");

        assertEquals("Indiranagar Metro", place.name());
        assertEquals("100 Feet Rd, Indiranagar, Bengaluru", place.address());
        assertEquals(12.9783, place.lat(), 1e-9);
        assertEquals(77.6408, place.lng(), 1e-9);
    }

    @Test
    void detailsWithoutCoordinatesIsAnError() {
        server.expect(once(), requestTo(containsString("/places/v1/details")))
                .andRespond(withSuccess("{\"status\":\"ok\",\"result\":{\"name\":\"Somewhere\"}}", MediaType.APPLICATION_JSON));
        assertThrows(GeocodingUnavailableException.class, () -> service.details("x")); // A place we cannot locate is useless
    }

    @Test
    void reverseKeepsTheExactPointTheUserChose() {
        server.expect(once(), requestTo(containsString("/places/v1/reverse-geocode?latlng=19.20000")))
                .andRespond(withSuccess("""
                        {"status":"ok","results":[{"formatted_address":"12 MG Road, Thane, Maharashtra",
                         "geometry":{"location":{"lat":19.2001,"lng":72.9702}}}]}
                        """, MediaType.APPLICATION_JSON));

        Place place = service.reverse(19.2, 72.97);

        assertEquals("12 MG Road, Thane, Maharashtra", place.address());
        assertEquals(19.2, place.lat(), 1e-9); // The pin, not the nearest building
        assertEquals(72.97, place.lng(), 1e-9);
    }

    @Test
    void reverseRejectsImpossibleCoordinates() {
        assertThrows(IllegalArgumentException.class, () -> service.reverse(123.0, 72.0)); // Latitude cannot exceed 90
    }

    @Test
    void missingApiKeyGivesAClearError() {
        OlaMapsGeocodingService unconfigured = new OlaMapsGeocodingService(RestClient.create(), ""); // No key
        GeocodingUnavailableException error = assertThrows(GeocodingUnavailableException.class,
                () -> unconfigured.autocomplete("Koramangala"));
        assertTrue(error.getMessage().contains("OLA_MAPS_API_KEY")); // Tells the developer exactly what to set
    }

    @Test
    void providerErrorsNeverLeakTheApiKey() {
        server.expect(once(), requestTo(containsString("/places/v1/autocomplete"))).andRespond(withServerError()); // Ola is down
        GeocodingUnavailableException error = assertThrows(GeocodingUnavailableException.class,
                () -> service.autocomplete("Koramangala"));
        assertFalse(error.getMessage().contains("test-key")); // The key must not appear in any message
        assertNull(error.getCause()); // ...nor in a chained exception that carries the URL
    }
}
