package com.restaurant.features.deliveryboy;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeliveryAssignmentRepository extends JpaRepository<DeliveryAssignment, Long> {

    List<DeliveryAssignment> findByOrderIdOrderByAssignedAtDesc(Long orderId);

    Optional<DeliveryAssignment> findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(
            Long orderId,
            Collection<AssignmentStatus> statuses
    );

    Optional<DeliveryAssignment> findFirstByOrderIdOrderByAssignedAtDesc(Long orderId);

    List<DeliveryAssignment> findByDeliveryBoyIdOrderByAssignedAtDesc(Long deliveryBoyId);

    List<DeliveryAssignment> findByDeliveryBoyIdAndAssignmentStatusInOrderByAssignedAtDesc(
            Long deliveryBoyId,
            Collection<AssignmentStatus> statuses
    );

    boolean existsByDeliveryBoyIdAndAssignmentStatusIn(
            Long deliveryBoyId,
            Collection<AssignmentStatus> statuses
    );

    boolean existsByOrderIdAndAssignmentStatusIn(
            Long orderId,
            Collection<AssignmentStatus> statuses
    );

    boolean existsByOrderIdAndDeliveryBoyIdAndAssignmentStatus(
            Long orderId,
            Long deliveryBoyId,
            AssignmentStatus status
    );

    List<DeliveryAssignment> findByAssignmentStatusAndResponseDeadlineAtBefore(
            AssignmentStatus status,
            java.time.Instant deadline
    );

    List<DeliveryAssignment> findByAssignmentStatusInOrderByAssignedAtAsc(
            Collection<AssignmentStatus> statuses
    );

    long countByDeliveryBoyIdAndAssignmentStatus(Long deliveryBoyId, AssignmentStatus status);

    @Query("SELECT COUNT(a) FROM DeliveryAssignment a WHERE a.deliveryBoy.id = :deliveryBoyId AND a.assignmentStatus IN :statuses")
    long countActiveByDeliveryBoyId(
            @Param("deliveryBoyId") Long deliveryBoyId,
            @Param("statuses") Collection<AssignmentStatus> statuses
    );

    long countByDeliveryBoyId(Long deliveryBoyId);

    @Query("SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o JOIN FETCH a.deliveryBoy d ORDER BY a.assignedAt DESC")
    List<DeliveryAssignment> findAllWithOrderAndDeliveryBoy();

    @Query("SELECT a FROM DeliveryAssignment a JOIN FETCH a.order o JOIN FETCH a.deliveryBoy d WHERE d.id = :deliveryBoyId ORDER BY a.assignedAt DESC")
    List<DeliveryAssignment> findByDeliveryBoyIdWithOrder(@Param("deliveryBoyId") Long deliveryBoyId);

    void deleteByOrderId(Long orderId);
}
