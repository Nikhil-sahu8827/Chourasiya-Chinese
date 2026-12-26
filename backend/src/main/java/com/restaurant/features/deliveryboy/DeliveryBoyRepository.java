package com.restaurant.features.deliveryboy;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeliveryBoyRepository extends JpaRepository<DeliveryBoy, Long> {

    Optional<DeliveryBoy> findByUserId(Long userId);

    Optional<DeliveryBoy> findByMobileNumber(String mobileNumber);

    Optional<DeliveryBoy> findByEmailIgnoreCase(String email);

    boolean existsByMobileNumber(String mobileNumber);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByMobileNumberAndIdNot(String mobileNumber, Long id);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    List<DeliveryBoy> findAllByOrderByCreatedAtDesc();

    List<DeliveryBoy> findByActiveTrueAndAvailabilityStatusOrderByLastAssignedAtAscCompletedDeliveriesCountAscIdAsc(
            AvailabilityStatus availabilityStatus
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT d FROM DeliveryBoy d
            WHERE d.active = true
              AND d.availabilityStatus = :status
            ORDER BY
              d.activeDeliveryCount ASC,
              CASE WHEN d.lastAssignedAt IS NULL THEN 0 ELSE 1 END ASC,
              d.lastAssignedAt ASC,
              d.completedDeliveriesCount ASC,
              d.id ASC
            """)
    List<DeliveryBoy> findAvailableForAssignmentWithLock(@Param("status") AvailabilityStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT d FROM DeliveryBoy d
            WHERE d.active = true
              AND d.availabilityStatus IN :statuses
            ORDER BY
              d.activeDeliveryCount ASC,
              CASE WHEN d.lastAssignedAt IS NULL THEN 0 ELSE 1 END ASC,
              d.lastAssignedAt ASC,
              d.completedDeliveriesCount ASC,
              d.id ASC
            """)
    List<DeliveryBoy> findActiveForAssignmentWithLock(@Param("statuses") Collection<AvailabilityStatus> statuses);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM DeliveryBoy d WHERE d.id = :id")
    Optional<DeliveryBoy> findByIdWithLock(@Param("id") Long id);

    long countByActiveTrueAndAvailabilityStatus(AvailabilityStatus availabilityStatus);
}
