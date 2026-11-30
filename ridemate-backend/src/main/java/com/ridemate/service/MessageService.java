package com.ridemate.service;

import com.ridemate.document.MessageDocument;
import com.ridemate.dto.response.ConversationDTO;
import com.ridemate.model.User;
import com.ridemate.repository.mongo.MessageMongoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j; // Gives us a logger named log
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j // Adds the logger used below
@Service
@RequiredArgsConstructor
public class MessageService {

    private static final int MAX_LENGTH = 1000; // Longest message allowed

    private final MessageMongoRepository messageMongoRepository;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    public MessageDocument sendMessage(Long senderId, Long receiverId, String content) {
        if (receiverId == null || receiverId.equals(senderId)) { // Nobody to talk to, or yourself
            throw new RuntimeException("Choose someone else to message"); // Becomes HTTP 400
        }
        String text = content == null ? "" : content.trim(); // Trim stray spaces
        if (text.isEmpty()) { // Nothing to send
            throw new RuntimeException("Message cannot be empty"); // Becomes HTTP 400
        }
        if (text.length() > MAX_LENGTH) { // Too long
            throw new RuntimeException("Message can be at most " + MAX_LENGTH + " characters"); // Becomes HTTP 400
        }
        User sender = userService.getUserById(senderId); // Validates the sender exists
        User receiver = userService.getUserById(receiverId); // Validates the receiver exists

        MessageDocument message = MessageDocument.builder()
                .senderId(senderId)
                .receiverId(receiverId)
                .content(text)
                .build();

        MessageDocument savedMessage = messageMongoRepository.save(message);

        // Push it live. Both people get a copy: the receiver sees it appear, and the sender's other tabs stay in step.
        pushToUser(receiver.getEmail(), savedMessage);
        pushToUser(sender.getEmail(), savedMessage);

        return savedMessage;
    }

    // Live delivery. A user's WebSocket session is known by the name the login gave it, which is the email,
    // so the email (not the numeric id) is the address. A failure here must never lose the saved message.
    private void pushToUser(String email, MessageDocument message) {
        try {
            messagingTemplate.convertAndSendToUser(email, "/queue/messages", message); // Arrives at /user/queue/messages in that user's browser
        } catch (RuntimeException e) {
            log.warn("Live delivery of message {} failed: {}", message.getId(), e.getMessage()); // The message is saved; the user sees it on next load
        }
    }

    // Marks everything a contact sent to this user as read; returns how many messages changed
    public int markConversationRead(Long userId, Long otherUserId) {
        List<MessageDocument> unread = messageMongoRepository.findByReceiverIdAndSenderIdAndIsReadFalse(userId, otherUserId); // Only messages sent TO this user
        unread.forEach(m -> m.setIsRead(true)); // Flag each one
        messageMongoRepository.saveAll(unread); // Persist the flags
        return unread.size(); // How many were unread
    }

    public List<MessageDocument> getConversation(Long user1Id, Long user2Id) {
        return messageMongoRepository.findConversation(user1Id, user2Id).stream()
                .sorted(Comparator.comparing(MessageDocument::getCreatedAt)) // Oldest first, so the chat reads top to bottom
                .collect(Collectors.toList());
    }

    public List<MessageDocument> getUnreadMessages(Long userId) {
        return messageMongoRepository.findByReceiverIdAndIsReadFalse(userId);
    }

    // Groups all messages involving the user into one entry per contact, sorted by recency.
    // Done in Java rather than MongoDB aggregation to keep it readable and avoid pipeline complexity.
    public List<ConversationDTO> getConversations(Long userId) {
        List<MessageDocument> all = messageMongoRepository
                .findBySenderIdOrReceiverIdOrderByCreatedAtDesc(userId, userId);

        // LinkedHashMap preserves insertion order — first entry per key = most recent message
        Map<Long, MessageDocument> lastMessageByContact = new LinkedHashMap<>();
        Map<Long, Integer> unreadByContact = new HashMap<>();

        for (MessageDocument msg : all) {
            Long contactId = msg.getSenderId().equals(userId) ? msg.getReceiverId() : msg.getSenderId();
            lastMessageByContact.putIfAbsent(contactId, msg);
            if (msg.getReceiverId().equals(userId) && !msg.getIsRead()) {
                unreadByContact.merge(contactId, 1, Integer::sum);
            }
        }

        return lastMessageByContact.entrySet().stream().map(entry -> {
            User contact = userService.getUserById(entry.getKey());
            MessageDocument last = entry.getValue();
            return ConversationDTO.builder()
                    .otherUserId(contact.getId())
                    .firstName(contact.getFirstName())
                    .lastName(contact.getLastName())
                    .profilePicture(contact.getProfilePicture())
                    .lastMessage(last.getContent())
                    .lastMessageTime(last.getCreatedAt())
                    .unreadCount(unreadByContact.getOrDefault(entry.getKey(), 0))
                    .build();
        }).collect(Collectors.toList());
    }

    public MessageDocument markAsRead(String messageId) {
        MessageDocument message = messageMongoRepository.findById(messageId)
                .orElseThrow(() -> new RuntimeException("Message not found"));

        message.setIsRead(true);
        return messageMongoRepository.save(message);
    }
}