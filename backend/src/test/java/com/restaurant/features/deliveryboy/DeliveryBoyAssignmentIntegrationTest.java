package com.restaurant.features.deliveryboy;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ConflictException;
import com.restaurant.features.auth.Role;
import com.restaurant.features.auth.User;
import com.restaurant.features.auth.UserRepository;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.*;
import com.restaurant.features.orders.Order;
import com.restaurant.features.orders.OrderRepository;
import com.restaurant.features.orders.OrderService;
import com.restaurant.features.orders.OrderStatus;
import com.restaurant.features.orders.dto.OrderDtos.OrderDto;
import com.restaurant.features.orders.dto.OrderDtos.UpdateOrderStatusRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.TestPropertySource;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:deliveryboytest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.jwt.secret=VGVzdFNlY3JldEtleUZvckRlbGl2ZXJ5Qm95SW50ZWdyYXRpb25UZXN0czEyMzQ1Njc4OTAxMjM0NTY="
})
class DeliveryBoyAssignmentIntegrationTest {

    @Autowired
    private DeliveryBoyService deliveryBoyService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private DeliveryBoyRepository deliveryBoyRepository;

    @Autowired
    private DeliveryAssignmentRepository assignmentRepository;

    @Autowired
    private DeliveryStatusHistoryRepository historyRepository;

    @Autowired
    private OrderNotificationRepository notificationRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private UserRepository userRepository;

    private User adminUser;
    private User customerUser;

    @BeforeEach
    void setUp() {
        historyRepository.deleteAll();
        assignmentRepository.deleteAll();
        notificationRepository.deleteAll();
        deliveryBoyRepository.deleteAll();
        orderRepository.deleteAll();
        userRepository.deleteAll();

        adminUser = new User();
        adminUser.setFullName("Test Admin");
        adminUser.setEmail("admin@test.local");
        adminUser.setMobileNumber("9000000001");
        adminUser.setPasswordHash("hashed");
        adminUser.setRole(Role.ADMIN);
        adminUser = userRepository.save(adminUser);

        customerUser = new User();
        customerUser.setFullName("Test Customer");
        customerUser.setEmail("customer@test.local");
        customerUser.setMobileNumber("9000000002");
        customerUser.setPasswordHash("hashed");
        customerUser.setRole(Role.CUSTOMER);
        customerUser = userRepository.save(customerUser);
    }

    private Order createPendingOrder(String orderNumber) {
        Order order = new Order();
        order.setOrderNumber(orderNumber);
        order.setUserId(customerUser.getId());
        order.setCustomerName("Test Customer");
        order.setCustomerMobile("9000000002");
        order.setDeliveryAddress("123 Main Market Road");
        order.setTotalAmount(new BigDecimal("250.00"));
        order.setPaymentMode("COD");
        order.setOrderStatus(OrderStatus.PENDING);
        return orderRepository.save(order);
    }

    private DeliveryBoyDto createRider(String name, String mobile, String whatsapp) {
        return deliveryBoyService.createDeliveryBoy(new CreateDeliveryBoyRequest(
                name, mobile, whatsapp, null, "secret123", "Indore, MP", null, true, AvailabilityStatus.AVAILABLE
        ));
    }

    @Test
    void assignBeforeAccept_isBlocked_andAcceptThenAssignNotifiesCustomerAndRider() {
        DeliveryBoyDto rider = createRider("Ravi Kumar", "9876500001", "+91 98765-00001");
        Order order = createPendingOrder("ORD-TEST-001");

        // 1. Cannot assign a delivery boy before restaurant acceptance
        assertThrows(BadRequestException.class, () ->
                deliveryBoyService.manuallyAssignDeliveryBoy(
                        order.getId(), new AssignDeliveryBoyRequest(rider.id(), "Premature assign"), adminUser
                )
        );
        assertEquals(0, assignmentRepository.count());

        // 2. Admin accepts order -> status becomes ACCEPTED, customer NOT notified yet
        OrderDto accepted = orderService.updateOrderStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null),
                adminUser
        );
        assertEquals(OrderStatus.ACCEPTED, accepted.orderStatus());
        assertNull(accepted.assignedDeliveryBoyId());
        assertEquals(0, notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(customerUser.getId()).size());

        // Duplicate accept blocked
        assertThrows(ConflictException.class, () ->
                orderService.updateOrderStatus(order.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser)
        );

        // 3. Admin selects available delivery boy and assigns order
        OrderDeliveryDetailsDto assigned = deliveryBoyService.manuallyAssignDeliveryBoy(
                order.getId(), new AssignDeliveryBoyRequest(rider.id(), "Assigned after accept"), adminUser
        );
        assertEquals(OrderStatus.DELIVERY_BOY_ASSIGNED, assigned.orderStatus());
        assertEquals(rider.id(), assigned.deliveryBoy().id());

        // Rider is marked ASSIGNED immediately and cannot be assigned to another accepted order
        DeliveryBoy reloaded = deliveryBoyRepository.findById(rider.id()).orElseThrow();
        assertEquals(AvailabilityStatus.ASSIGNED, reloaded.getAvailabilityStatus());
        assertEquals(1, reloaded.getActiveDeliveryCount());

        Order secondOrder = createPendingOrder("ORD-TEST-001B");
        orderService.updateOrderStatus(secondOrder.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser);
        assertThrows(ConflictException.class, () ->
                deliveryBoyService.manuallyAssignDeliveryBoy(
                        secondOrder.getId(), new AssignDeliveryBoyRequest(rider.id(), "Double assign"), adminUser
                )
        );

        // Customer now receives confirmation notification with delivery boy's name
        List<OrderNotification> customerNotifs = notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(customerUser.getId());
        assertEquals(1, customerNotifs.size());
        assertTrue(customerNotifs.get(0).getMessage().contains("Your Order Has Been Confirmed!"));
        assertTrue(customerNotifs.get(0).getMessage().contains("Delivery Boy: Ravi Kumar"));

        // Delivery boy receives notification about the new order
        List<OrderNotification> riderNotifs = notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(rider.userId());
        assertEquals(1, riderNotifs.size());
        assertEquals("NEW_DELIVERY_ASSIGNMENT", riderNotifs.get(0).getType());
    }

    @Test
    void acceptOrder_whenNoDeliveryBoyAvailable_setsWaitingForDeliveryBoyStatus() {
        Order order = createPendingOrder("ORD-TEST-002");

        OrderDto accepted = orderService.updateOrderStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null),
                adminUser
        );

        assertEquals(OrderStatus.WAITING_FOR_DELIVERY_BOY, accepted.orderStatus());
        assertNull(accepted.assignedDeliveryBoyId());
        assertTrue(Boolean.TRUE.equals(accepted.waitingForDeliveryPartner()));
        // Customer must NOT receive confirmation until delivery boy is assigned
        assertEquals(0, notificationRepository.count());
    }

    @Test
    void manualAssignAndReassign_andPreventDuplicateActiveAssignment() {
        DeliveryBoyDto rider1 = createRider("Rider One", "9876500011", "9876500011");
        DeliveryBoyDto rider2 = createRider("Rider Two", "9876500012", "9876500012");
        Order order = createPendingOrder("ORD-TEST-003");
        order.setOrderStatus(OrderStatus.ACCEPTED);
        orderRepository.save(order);

        // Manual assign
        OrderDeliveryDetailsDto assigned = deliveryBoyService.manuallyAssignDeliveryBoy(
                order.getId(), new AssignDeliveryBoyRequest(rider1.id(), "Manual"), adminUser
        );
        assertEquals(rider1.id(), assigned.deliveryBoy().id());

        // Duplicate assignment blocked
        assertThrows(ConflictException.class, () ->
                deliveryBoyService.manuallyAssignDeliveryBoy(
                        order.getId(), new AssignDeliveryBoyRequest(rider2.id(), "Duplicate"), adminUser
                )
        );

        // Reassign to rider2
        OrderDeliveryDetailsDto reassigned = deliveryBoyService.reassignDeliveryBoy(
                order.getId(), new ReassignDeliveryBoyRequest(rider2.id(), "Rider 1 busy"), adminUser
        );
        assertEquals(rider2.id(), reassigned.deliveryBoy().id());

        // Rider 1 released back to AVAILABLE
        DeliveryBoy r1Reloaded = deliveryBoyRepository.findById(rider1.id()).orElseThrow();
        assertEquals(AvailabilityStatus.AVAILABLE, r1Reloaded.getAvailabilityStatus());
        assertEquals(0, r1Reloaded.getActiveDeliveryCount());

        // Rider 2 now ASSIGNED
        DeliveryBoy r2Reloaded = deliveryBoyRepository.findById(rider2.id()).orElseThrow();
        assertEquals(AvailabilityStatus.ASSIGNED, r2Reloaded.getAvailabilityStatus());
        assertEquals(1, r2Reloaded.getActiveDeliveryCount());
    }

    @Test
    void cancelOrder_releasesAssignedDeliveryBoy() {
        DeliveryBoyDto rider = createRider("Rider Cancel", "9876500021", "9876500021");
        Order order = createPendingOrder("ORD-TEST-004");

        orderService.updateOrderStatus(order.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser);
        deliveryBoyService.manuallyAssignDeliveryBoy(
                order.getId(), new AssignDeliveryBoyRequest(rider.id(), null), adminUser
        );
        assertEquals(AvailabilityStatus.ASSIGNED, deliveryBoyRepository.findById(rider.id()).orElseThrow().getAvailabilityStatus());

        orderService.updateOrderStatus(order.getId(), new UpdateOrderStatusRequest(OrderStatus.CANCELLED, "Customer cancelled"), adminUser);

        DeliveryBoy reloaded = deliveryBoyRepository.findById(rider.id()).orElseThrow();
        assertEquals(AvailabilityStatus.AVAILABLE, reloaded.getAvailabilityStatus());
        assertEquals(0, reloaded.getActiveDeliveryCount());
    }

    @Test
    void rejectedOrder_doesNotReceiveAssignment() {
        DeliveryBoyDto rider = createRider("Rider Free", "9876500031", "9876500031");
        Order order = createPendingOrder("ORD-TEST-005");

        OrderDto rejected = orderService.updateOrderStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.REJECTED, "Kitchen full"),
                adminUser
        );

        assertEquals(OrderStatus.REJECTED, rejected.orderStatus());
        assertNull(rejected.assignedDeliveryBoyId());
        assertEquals(0, assignmentRepository.count());
        assertThrows(BadRequestException.class, () ->
                deliveryBoyService.manuallyAssignDeliveryBoy(
                        order.getId(), new AssignDeliveryBoyRequest(rider.id(), null), adminUser
                )
        );
    }

    @Test
    void deliveryBoyUpdatesStatus_andCannotAccessAnotherRidersOrder() {
        DeliveryBoyDto rider1 = createRider("Rider A", "9876500041", "9876500041");
        DeliveryBoyDto rider2 = createRider("Rider B", "9876500042", "9876500042");
        User rider1User = userRepository.findById(rider1.userId()).orElseThrow();
        User rider2User = userRepository.findById(rider2.userId()).orElseThrow();

        Order order = createPendingOrder("ORD-TEST-006");
        order.setOrderStatus(OrderStatus.ACCEPTED);
        orderRepository.save(order);

        deliveryBoyService.manuallyAssignDeliveryBoy(
                order.getId(), new AssignDeliveryBoyRequest(rider1.id(), null), adminUser
        );

        // Rider 2 cannot view or update Rider 1's order
        assertThrows(AccessDeniedException.class, () ->
                deliveryBoyService.getDeliveryBoyOrderById(rider2User, order.getId())
        );
        assertThrows(AccessDeniedException.class, () ->
                deliveryBoyService.updateDeliveryBoyOrderStatus(
                        rider2User, order.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.COMPLETED, null)
                )
        );

        // Rider 1 moves to PICKED_UP -> ON_DELIVERY
        DeliveryOrderDto pickedUpDto = deliveryBoyService.updateDeliveryBoyOrderStatus(
                rider1User, order.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.PICKED_UP, "Picked up from kitchen")
        );
        assertEquals(OrderStatus.PICKED_UP, pickedUpDto.orderStatus());
        assertEquals(AvailabilityStatus.ON_DELIVERY, deliveryBoyRepository.findById(rider1.id()).orElseThrow().getAvailabilityStatus());

        // Rider 1 moves to OUT_FOR_DELIVERY -> ON_DELIVERY
        DeliveryOrderDto outDto = deliveryBoyService.updateDeliveryBoyOrderStatus(
                rider1User, order.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.OUT_FOR_DELIVERY, "On the way")
        );
        assertEquals(OrderStatus.OUT_FOR_DELIVERY, outDto.orderStatus());
        assertEquals(AvailabilityStatus.ON_DELIVERY, deliveryBoyRepository.findById(rider1.id()).orElseThrow().getAvailabilityStatus());

        // Rider 1 completes -> AVAILABLE & completed count incremented
        DeliveryOrderDto doneDto = deliveryBoyService.updateDeliveryBoyOrderStatus(
                rider1User, order.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.COMPLETED, "Delivered")
        );
        assertEquals(OrderStatus.COMPLETED, doneDto.orderStatus());
        DeliveryBoy r1Done = deliveryBoyRepository.findById(rider1.id()).orElseThrow();
        assertEquals(AvailabilityStatus.AVAILABLE, r1Done.getAvailabilityStatus());
        assertEquals(1, r1Done.getCompletedDeliveriesCount());
        assertEquals(0, r1Done.getActiveDeliveryCount());

        // Cannot manually assign to completed order
        assertThrows(BadRequestException.class, () ->
                deliveryBoyService.manuallyAssignDeliveryBoy(
                        order.getId(), new AssignDeliveryBoyRequest(rider2.id(), null), adminUser
                )
        );
    }

    @Test
    void whatsAppHelper_normalizesIndianNumbersCorrectly() {
        assertEquals("919876543210", WhatsAppUrlHelper.normalizeForWhatsApp("9876543210"));
        assertEquals("919876543210", WhatsAppUrlHelper.normalizeForWhatsApp("+91 98765-43210"));
        assertEquals("919876543210", WhatsAppUrlHelper.normalizeForWhatsApp("09876543210"));
    }

    @Test
    void deliveryBoyReceivesLocationAndProperAddress_onAssignmentAndOrderConfirmation() {
        DeliveryBoyDto rider = createRider("Amit Sharma", "9876500011", "9876500011");
        Order order = createPendingOrder("ORD-LOC-001");
        order.setDeliveryAddress("Flat 402, Vijay Nagar, Indore, MP 452010");
        order.setDeliveryInstructions("Call on arrival at main gate");
        order.setLatitude(22.7533);
        order.setLongitude(75.8937);
        order = orderRepository.save(order);

        // 1. Accept order first, then assign delivery boy -> rider immediately gets notification with proper address & location
        orderService.updateOrderStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null),
                adminUser
        );
        deliveryBoyService.manuallyAssignDeliveryBoy(
                order.getId(), new AssignDeliveryBoyRequest(rider.id(), "Assign"), adminUser
        );
        List<OrderNotification> afterAssign = notificationRepository
                .findTop30ByRecipientUserIdOrderByCreatedAtDesc(rider.userId());
        assertEquals(1, afterAssign.size());
        assertEquals("NEW_DELIVERY_ASSIGNMENT", afterAssign.get(0).getType());
        assertTrue(afterAssign.get(0).getMessage().contains("Flat 402, Vijay Nagar, Indore, MP 452010"));
        assertTrue(afterAssign.get(0).getMessage().contains("22.7533,75.8937"));
        assertTrue(afterAssign.get(0).getMessage().contains("Call on arrival at main gate"));

        // 2. Delivery boy portal order DTO includes restaurant origin, distance, and googleMapsUrl
        User riderUser = userRepository.findById(rider.userId()).orElseThrow();
        List<DeliveryOrderDto> riderOrders = deliveryBoyService.getDeliveryBoyOrders(riderUser, false);
        assertEquals(1, riderOrders.size());
        DeliveryOrderDto dto = riderOrders.get(0);
        assertEquals("Flat 402, Vijay Nagar, Indore, MP 452010", dto.deliveryAddress());
        assertNotNull(dto.restaurantLatitude());
        assertNotNull(dto.restaurantLongitude());
        assertNotNull(dto.restaurantAddress());
        assertNotNull(dto.distanceKm());
        assertTrue(dto.googleMapsUrl().contains("22.7533,75.8937"));
    }

    @Test
    void whenAllRidersBusy_showsEta_autoAssignsOnCompletion_andReassignsOnReject() {
        DeliveryBoyDto rider1 = createRider("Rahul", "9876500081", "9876500081");
        DeliveryBoyDto rider2 = createRider("Vikram", "9876500082", "9876500082");
        User rider1User = userRepository.findById(rider1.userId()).orElseThrow();
        User rider2User = userRepository.findById(rider2.userId()).orElseThrow();

        // Both riders are busy on active orders
        Order order1 = createPendingOrder("ORD-QUEUE-001");
        order1.setEstimatedDeliveryMinutes(15);
        order1 = orderRepository.save(order1);
        orderService.updateOrderStatus(order1.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser);
        deliveryBoyService.manuallyAssignDeliveryBoy(order1.getId(), new AssignDeliveryBoyRequest(rider1.id(), null), adminUser);

        Order order2 = createPendingOrder("ORD-QUEUE-002");
        order2.setEstimatedDeliveryMinutes(25);
        order2 = orderRepository.save(order2);
        orderService.updateOrderStatus(order2.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser);
        deliveryBoyService.manuallyAssignDeliveryBoy(order2.getId(), new AssignDeliveryBoyRequest(rider2.id(), null), adminUser);

        // New order accepted while all riders are busy -> WAITING_FOR_DELIVERY_BOY
        Order waitingOrder = createPendingOrder("ORD-QUEUE-003");
        OrderDto waitingDto = orderService.updateOrderStatus(
                waitingOrder.getId(), new UpdateOrderStatusRequest(OrderStatus.ACCEPTED, null), adminUser
        );
        assertEquals(OrderStatus.WAITING_FOR_DELIVERY_BOY, waitingDto.orderStatus());
        assertTrue(Boolean.TRUE.equals(waitingDto.waitingForDeliveryPartner()));
        assertEquals("Rahul", waitingDto.nextAvailableDeliveryBoyName());
        assertNotNull(waitingDto.nextAvailableInMinutes());
        assertNotNull(waitingDto.nextAvailableAt());

        // Rider 1 completes order1 -> waitingOrder is automatically assigned to Rahul (PENDING_ACCEPTANCE)
        deliveryBoyService.updateDeliveryBoyOrderStatus(
                rider1User, order1.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.COMPLETED, "Delivered")
        );
        Order reloadedWaiting = orderRepository.findById(waitingOrder.getId()).orElseThrow();
        assertEquals(rider1.id(), reloadedWaiting.getAssignedDeliveryBoyId());

        // Rider 2 also completes order2 so Vikram becomes available
        deliveryBoyService.updateDeliveryBoyOrderStatus(
                rider2User, order2.getId(), new UpdateDeliveryOrderStatusRequest(OrderStatus.COMPLETED, "Delivered")
        );

        // Rahul rejects waitingOrder -> automatically reassigned to Vikram!
        deliveryBoyService.rejectAssignedOrder(rider1User, waitingOrder.getId(), "Bike issue");
        Order afterReject = orderRepository.findById(waitingOrder.getId()).orElseThrow();
        assertEquals(rider2.id(), afterReject.getAssignedDeliveryBoyId());

        // Vikram accepts waitingOrder -> AssignmentStatus becomes ASSIGNED
        DeliveryOrderDto accepted = deliveryBoyService.acceptAssignedOrder(rider2User, waitingOrder.getId());
        assertEquals(AssignmentStatus.ASSIGNED, accepted.assignmentStatus());
    }
}
