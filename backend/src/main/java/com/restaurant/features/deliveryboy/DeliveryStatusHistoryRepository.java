package com.restaurant.features.deliveryboy;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeliveryStatusHistoryRepository extends JpaRepository<DeliveryStatusHistory, Long> {
    List<DeliveryStatusHistory> findByOrderIdOrderByCreatedAtAsc(Long orderId);
    void deleteByOrderId(Long orderId);
}
