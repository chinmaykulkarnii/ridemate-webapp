package com.ridemate.config; // Same package as the other config classes

import org.springframework.beans.factory.annotation.Value; // Reads settings from application.properties
import org.springframework.context.annotation.Bean; // Marks a method whose result Spring manages
import org.springframework.context.annotation.Configuration; // Marks this class as a source of beans
import org.springframework.http.client.SimpleClientHttpRequestFactory; // Plain JDK HTTP with timeout settings
import org.springframework.web.client.RestClient; // Spring's modern HTTP client

@Configuration // Spring reads this class at startup
public class OlaMapsConfig {

    // HTTP client for Ola Maps: fixed base URL, short timeouts so a slow provider never freezes the search box
    @Bean("olaRestClient") // Name used by @Qualifier in OlaMapsGeocodingService
    public RestClient olaRestClient(@Value("${ola.maps.base-url:https://api.olamaps.io}") String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory(); // Controls connection settings
        factory.setConnectTimeout(3000); // Give up connecting after 3 seconds
        factory.setReadTimeout(5000); // Give up waiting for the answer after 5 seconds
        return RestClient.builder() // Build the client
                .baseUrl(baseUrl) // All paths are relative to this
                .requestFactory(factory) // Apply the timeouts
                .build();
    }
}
