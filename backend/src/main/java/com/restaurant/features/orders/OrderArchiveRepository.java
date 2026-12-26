package com.restaurant.features.orders;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface OrderArchiveRepository extends JpaRepository<OrderArchive, Long> {
    boolean existsByOrderNumber(String orderNumber);

    void deleteByOrderCreatedAtBefore(Instant cutoff);
}
