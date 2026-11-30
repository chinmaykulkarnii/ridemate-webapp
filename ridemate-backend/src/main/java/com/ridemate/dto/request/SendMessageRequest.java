package com.ridemate.dto.request; // Same package as the other request bodies

import lombok.Data; // Getters and setters

// What the chat box sends. The sender is never part of it: the server takes it from the logged-in session.
@Data // Lombok generates getters and setters
public class SendMessageRequest {
    private Long receiverId; // Who the message is for
    private String content; // The text, 1 to 1000 characters
}
