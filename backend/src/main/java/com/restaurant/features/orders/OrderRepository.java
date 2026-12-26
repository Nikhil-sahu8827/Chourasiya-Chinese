package com.restaurant.features.orders;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    Optional<Order> findByOrderNumber(String orderNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdWithLock(@Param("id") Long id);

    Page<Order> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<Order> findByOrderStatusOrderByCreatedAtDesc(OrderStatus status, Pageable pageable);

    List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Order> findByOrderNumberInOrderByCreatedAtDesc(Collection<String> orderNumbers);

    long countByOrderStatus(OrderStatus status);

    long countByCreatedAtGreaterThanEqual(Instant start);

    long countByOrderStatusAndCreatedAtGreaterThanEqual(OrderStatus status, Instant start);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.createdAt >= :start AND o.orderStatus NOT IN ('REJECTED', 'CANCELLED')")
    BigDecimal sumSalesSince(@Param("start") Instant start);

    List<Order> findByOrderStatusInAndCreatedAtBefore(Collection<OrderStatus> statuses, Instant cutoff);

    List<Order> findByCreatedAtBefore(Instant cutoff);

    List<Order> findByAssignedDeliveryBoyIdIsNullAndOrderStatusInOrderByCreatedAtAsc(Collection<OrderStatus> statuses);
}
