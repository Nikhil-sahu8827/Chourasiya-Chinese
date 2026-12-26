package com.restaurant.features.delivery;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CustomerAddressRepository extends JpaRepository<CustomerAddress, Long> {
    List<CustomerAddress> findByUserIdOrderByIsDefaultDescUpdatedAtDesc(Long userId);
    Optional<CustomerAddress> findByIdAndUserId(Long id, Long userId);
}
