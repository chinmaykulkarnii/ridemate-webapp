package com.ridemate.controller;

import com.ridemate.document.MessageDocument;
import com.ridemate.dto.request.SendMessageRequest; // Body of the send call
import com.ridemate.dto.response.ConversationDTO;
import com.ridemate.model.User;
import com.ridemate.service.MessageService;
import com.ridemate.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import java.security.Principal; // The logged-in user of a WebSocket session
import java.util.List;
import java.util.Map;

@Controller
@RequiredArgsConstructor
@CrossOrigin(origins = "*", maxAge = 3600)
public class MessageController {

    private final MessageService messageService;
    private final UserService userService;

    // Send over WebSocket. The sender comes from the logged-in session: a browser can no longer pretend to be someone else.
    @MessageMapping("/chat.send")
    public void sendMessage(@Payload Map<String, Object> message, Principal principal) {
        User sender = userService.getUserByEmail(principal.getName()); // Who is really sending
        Long receiverId = Long.valueOf(message.get("receiverId").toString());
        String content = message.get("content").toString();

        messageService.sendMessage(sender.getId(), receiverId, content);
    }

    // Send over plain HTTP (what the chat box uses): returns the saved message or a readable error
    @PostMapping("/api/messages")
    @ResponseBody
    public ResponseEntity<MessageDocument> send(@RequestBody SendMessageRequest request, Authentication authentication) {
        User sender = userService.getUserByEmail(authentication.getName()); // Sender is always the logged-in user
        return ResponseEntity.ok(messageService.sendMessage(sender.getId(), request.getReceiverId(), request.getContent()));
    }

    // Opening a chat marks what the other person sent as read
    @PutMapping("/api/messages/conversation/{userId}/read")
    @ResponseBody
    public ResponseEntity<Map<String, Integer>> markConversationRead(@PathVariable Long userId, Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName()); // Who is reading
        return ResponseEntity.ok(Map.of("updated", messageService.markConversationRead(user.getId(), userId)));
    }

    @GetMapping("/api/messages/conversations")
    @ResponseBody
    public ResponseEntity<List<ConversationDTO>> getConversations(Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName());
        return ResponseEntity.ok(messageService.getConversations(user.getId()));
    }

    @GetMapping("/api/messages/conversation/{userId}")
    @ResponseBody
    public ResponseEntity<List<MessageDocument>> getConversation(@PathVariable Long userId,
                                                         Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName());
        return ResponseEntity.ok(messageService.getConversation(user.getId(), userId));
    }

    @GetMapping("/api/messages/unread")
    @ResponseBody
    public ResponseEntity<List<MessageDocument>> getUnreadMessages(Authentication authentication) {
        User user = userService.getUserByEmail(authentication.getName());
        return ResponseEntity.ok(messageService.getUnreadMessages(user.getId()));
    }

    @PutMapping("/api/messages/{id}/read")
    @ResponseBody
    public ResponseEntity<MessageDocument> markAsRead(@PathVariable String id) {
        return ResponseEntity.ok(messageService.markAsRead(id));
    }
}