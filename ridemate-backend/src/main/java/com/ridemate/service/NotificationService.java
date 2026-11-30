package com.ridemate.service;

import com.ridemate.document.NotificationDocument;
import com.ridemate.model.User; // Needed for the email the live push is addressed to
import com.ridemate.repository.mongo.NotificationMongoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationMongoRepository notificationMongoRepository;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    // Original 3-argument version kept so existing callers still work; it creates a notification with no link
    public NotificationDocument createNotification(Long userId, String title, String message) {
        return createNotification(userId, title, message, null); // Delegate with "no link"
    }

    // Creates a notification that opens the given in-app path (e.g. "/my-rides?ride=5") when clicked
    public NotificationDocument createNotification(Long userId, String title, String message, String link) {
        // Validate user exists (we also need their email below)
        User user = userService.getUserById(userId);

        NotificationDocument notification = NotificationDocument.builder()
                .userId(userId)
                .title(title)
                .message(message)
                .link(link) // Where the frontend should take the user on click
                .build();

        NotificationDocument savedNotification = notificationMongoRepository.save(notification);

        // Send real-time notification via WebSocket
        // The WebSocket session is known by the login name (the email), so that is the address
        messagingTemplate.convertAndSendToUser(
                user.getEmail(),
                "/queue/notifications",
                savedNotification
        );

        return savedNotification;
    }

    public List<NotificationDocument> getUserNotifications(Long userId) {
        return notificationMongoRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<NotificationDocument> getUnreadNotifications(Long userId) {
        return notificationMongoRepository.findByUserIdAndIsReadFalse(userId);
    }

    public NotificationDocument markAsRead(String notificationId) {
        NotificationDocument notification = notificationMongoRepository.findById(notificationId)
                .orElseThrow(() -> new RuntimeException("Notification not found"));

        notification.setIsRead(true);
        return notificationMongoRepository.save(notification);
    }

    public void markAllAsRead(Long userId) {
        List<NotificationDocument> notifications = getUnreadNotifications(userId);
        notifications.forEach(n -> n.setIsRead(true));
        notificationMongoRepository.saveAll(notifications);
    }
}
