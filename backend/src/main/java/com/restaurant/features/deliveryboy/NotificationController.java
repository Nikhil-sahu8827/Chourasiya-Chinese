package com.restaurant.features.deliveryboy;

import com.restaurant.features.auth.User;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.NotificationDto;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final DeliveryBoyService deliveryBoyService;

    public NotificationController(DeliveryBoyService deliveryBoyService) {
        this.deliveryBoyService = deliveryBoyService;
    }

    @GetMapping
    public ResponseEntity<List<NotificationDto>> getMyNotifications(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(deliveryBoyService.getNotificationsForUser(user));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<Map<String, Boolean>> markRead(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        deliveryBoyService.markNotificationRead(id, user);
        return ResponseEntity.ok(Map.of("read", true));
    }
}
