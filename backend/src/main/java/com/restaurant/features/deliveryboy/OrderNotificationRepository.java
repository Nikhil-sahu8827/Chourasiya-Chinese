package com.restaurant.features.deliveryboy;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface OrderNotificationRepository extends JpaRepository<OrderNotification, Long> {
    List<OrderNotification> findTop30ByRecipientUserIdOrderByCreatedAtDesc(Long recipientUserId);
    long countByRecipientUserIdAndReadFlagFalse(Long recipientUserId);
    List<OrderNotification> findTop30ByRecipientRoleOrderByCreatedAtDesc(String recipientRole);
    void deleteByOrderId(Long orderId);
    void deleteByCreatedAtBefore(Instant cutoff);
}
