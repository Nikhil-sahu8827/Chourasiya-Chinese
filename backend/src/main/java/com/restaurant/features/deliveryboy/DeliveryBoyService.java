package com.restaurant.features.deliveryboy;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ConflictException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.common.exception.UnauthorizedException;
import com.restaurant.features.auth.Role;
import com.restaurant.features.auth.User;
import com.restaurant.features.auth.UserRepository;
import com.restaurant.features.delivery.DeliveryDistanceCalculator;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.*;
import com.restaurant.features.orders.Order;
import com.restaurant.features.orders.OrderRepository;
import com.restaurant.features.orders.OrderStatus;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSetting;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class DeliveryBoyService {

    public static final Set<AssignmentStatus> ACTIVE_ASSIGNMENT_STATUSES =
            EnumSet.of(AssignmentStatus.PENDING_ACCEPTANCE, AssignmentStatus.ASSIGNED, AssignmentStatus.ON_DELIVERY);

    private static final Set<OrderStatus> WAITING_ORDER_STATUSES =
            EnumSet.of(OrderStatus.ACCEPTED, OrderStatus.WAITING_FOR_DELIVERY_BOY, OrderStatus.PREPARING, OrderStatus.READY);

    private static final Set<OrderStatus> NON_ASSIGNABLE_ORDER_STATUSES =
            EnumSet.of(OrderStatus.REJECTED, OrderStatus.CANCELLED, OrderStatus.COMPLETED);

    private static final Set<OrderStatus> DELIVERY_BOY_ALLOWED_STATUSES =
            EnumSet.of(OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.PICKED_UP, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.COMPLETED);

    private final DeliveryBoyRepository deliveryBoyRepository;
    private final DeliveryAssignmentRepository assignmentRepository;
    private final DeliveryStatusHistoryRepository historyRepository;
    private final OrderNotificationRepository notificationRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final RestaurantService restaurantService;
    private final PasswordEncoder passwordEncoder;
    private final SimpMessagingTemplate messagingTemplate;
    private final long responseTimeoutSeconds;

    public DeliveryBoyService(
            DeliveryBoyRepository deliveryBoyRepository,
            DeliveryAssignmentRepository assignmentRepository,
            DeliveryStatusHistoryRepository historyRepository,
            OrderNotificationRepository notificationRepository,
            OrderRepository orderRepository,
            UserRepository userRepository,
            RestaurantService restaurantService,
            PasswordEncoder passwordEncoder,
            SimpMessagingTemplate messagingTemplate,
            @Value("${app.delivery.assignment-response-timeout-seconds:120}") long responseTimeoutSeconds
    ) {
        this.deliveryBoyRepository = deliveryBoyRepository;
        this.assignmentRepository = assignmentRepository;
        this.historyRepository = historyRepository;
        this.notificationRepository = notificationRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.restaurantService = restaurantService;
        this.passwordEncoder = passwordEncoder;
        this.messagingTemplate = messagingTemplate;
        this.responseTimeoutSeconds = responseTimeoutSeconds;
    }

    // -------------------------------------------------------------------------
    // Admin: Delivery Boy Management CRUD
    // -------------------------------------------------------------------------

    @Transactional
    public DeliveryBoyDto createDeliveryBoy(CreateDeliveryBoyRequest req) {
        String mobile = WhatsAppUrlHelper.normalizeLocalMobile(req.mobileNumber());
        if (mobile.length() < 10) {
            throw new BadRequestException("Please enter a valid 10-digit mobile number.");
        }
        String rawWhatsapp = (req.whatsappNumber() != null && !req.whatsappNumber().isBlank())
                ? req.whatsappNumber()
                : req.mobileNumber();
        String whatsapp = WhatsAppUrlHelper.normalizeForWhatsApp(rawWhatsapp);
        if (whatsapp.length() < 10) {
            throw new BadRequestException("Please enter a valid WhatsApp number.");
        }

        if (deliveryBoyRepository.existsByMobileNumber(mobile) || userRepository.existsByMobileNumber(mobile)) {
            throw new ConflictException("A delivery boy or account with this mobile number already exists.");
        }

        String email = normalizeOptionalEmail(req.email());
        if (email != null && (deliveryBoyRepository.existsByEmailIgnoreCase(email) || userRepository.existsByEmailIgnoreCase(email))) {
            throw new ConflictException("A delivery boy or account with this email already exists.");
        }

        // User table requires a unique non-null email; generate a deterministic internal email when omitted
        String userEmail = email != null ? email : ("rider." + mobile + "@delivery.chourasiya.local");
        String passwordHash = passwordEncoder.encode(req.password());

        User user = new User();
        user.setFullName(req.name().trim());
        user.setEmail(userEmail);
        user.setMobileNumber(mobile);
        user.setPasswordHash(passwordHash);
        user.setRole(Role.DELIVERY_BOY);
        User savedUser = userRepository.save(user);

        DeliveryBoy boy = new DeliveryBoy();
        boy.setUserId(savedUser.getId());
        boy.setName(req.name().trim());
        boy.setMobileNumber(mobile);
        boy.setWhatsappNumber(whatsapp);
        boy.setEmail(email);
        boy.setPassword(passwordHash);
        boy.setAddress(trimOrNull(req.address()));
        boy.setProfileImageUrl(trimOrNull(req.profileImageUrl()));
        boolean isActive = req.active() == null || req.active();
        boy.setActive(isActive);
        boy.setAvailabilityStatus(
                !isActive
                        ? AvailabilityStatus.OFFLINE
                        : (req.availabilityStatus() != null ? req.availabilityStatus() : AvailabilityStatus.AVAILABLE)
        );
        boy.setActiveDeliveryCount(0);
        boy.setCompletedDeliveriesCount(0);

        return DeliveryBoyDto.from(deliveryBoyRepository.save(boy));
    }

    @Transactional(readOnly = true)
    public List<DeliveryBoyDto> getAllDeliveryBoys(Boolean availableOnly) {
        List<DeliveryBoy> list = Boolean.TRUE.equals(availableOnly)
                ? deliveryBoyRepository.findByActiveTrueAndAvailabilityStatusOrderByLastAssignedAtAscCompletedDeliveriesCountAscIdAsc(
                        AvailabilityStatus.AVAILABLE)
                : deliveryBoyRepository.findAllByOrderByCreatedAtDesc();
        return list.stream().map(DeliveryBoyDto::from).toList();
    }

    @Transactional(readOnly = true)
    public DeliveryBoyDetailDto getDeliveryBoyDetail(Long id) {
        DeliveryBoy boy = deliveryBoyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy not found."));
        RestaurantSetting setting = restaurantService.getOrCreateSetting();

        List<DeliveryOrderDto> assignedOrders = assignmentRepository
                .findByDeliveryBoyIdAndAssignmentStatusInOrderByAssignedAtDesc(id, ACTIVE_ASSIGNMENT_STATUSES)
                .stream()
                .map(a -> DeliveryOrderDto.from(a, setting))
                .toList();

        List<DeliveryOrderDto> completedOrders = assignmentRepository
                .findByDeliveryBoyIdAndAssignmentStatusInOrderByAssignedAtDesc(id, Set.of(AssignmentStatus.COMPLETED))
                .stream()
                .map(a -> DeliveryOrderDto.from(a, setting))
                .toList();

        return new DeliveryBoyDetailDto(DeliveryBoyDto.from(boy), assignedOrders, completedOrders);
    }

    @Transactional
    public DeliveryBoyDto updateDeliveryBoy(Long id, UpdateDeliveryBoyRequest req) {
        DeliveryBoy boy = deliveryBoyRepository.findByIdWithLock(id)
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy not found."));

        String mobile = WhatsAppUrlHelper.normalizeLocalMobile(req.mobileNumber());
        if (mobile.length() < 10) {
            throw new BadRequestException("Please enter a valid 10-digit mobile number.");
        }
        String rawWhatsapp = (req.whatsappNumber() != null && !req.whatsappNumber().isBlank())
                ? req.whatsappNumber()
                : req.mobileNumber();
        String whatsapp = WhatsAppUrlHelper.normalizeForWhatsApp(rawWhatsapp);
        if (whatsapp.length() < 10) {
            throw new BadRequestException("Please enter a valid WhatsApp number.");
        }

        if (deliveryBoyRepository.existsByMobileNumberAndIdNot(mobile, id)) {
            throw new ConflictException("Another delivery boy already uses this mobile number.");
        }

        String email = normalizeOptionalEmail(req.email());
        if (email != null && deliveryBoyRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new ConflictException("Another delivery boy already uses this email.");
        }

        boy.setName(req.name().trim());
        boy.setMobileNumber(mobile);
        boy.setWhatsappNumber(whatsapp);
        boy.setEmail(email);
        boy.setAddress(trimOrNull(req.address()));
        boy.setProfileImageUrl(trimOrNull(req.profileImageUrl()));

        if (req.password() != null && !req.password().isBlank()) {
            boy.setPassword(passwordEncoder.encode(req.password()));
        }

        if (req.active() != null) {
            if (!req.active() && hasActiveAssignments(boy.getId())) {
                throw new ConflictException("Cannot deactivate delivery boy while active orders are assigned. Reassign orders first.");
            }
            boy.setActive(req.active());
            if (!req.active()) {
                boy.setAvailabilityStatus(AvailabilityStatus.OFFLINE);
            }
        }

        if (req.availabilityStatus() != null && boy.isActive()) {
            if (req.availabilityStatus() == AvailabilityStatus.AVAILABLE && hasActiveAssignments(boy.getId())) {
                throw new ConflictException("Cannot mark as AVAILABLE while active orders are still assigned.");
            }
            boy.setAvailabilityStatus(req.availabilityStatus());
        }

        DeliveryBoy saved = deliveryBoyRepository.save(boy);

        if (saved.getUserId() != null) {
            userRepository.findById(saved.getUserId()).ifPresent(u -> {
                u.setFullName(saved.getName());
                u.setMobileNumber(saved.getMobileNumber());
                u.setEmail(saved.getEmail() != null ? saved.getEmail() : ("rider." + saved.getMobileNumber() + "@delivery.chourasiya.local"));
                u.setPasswordHash(saved.getPassword());
                userRepository.save(u);
            });
        }

        return DeliveryBoyDto.from(saved);
    }

    @Transactional
    public DeliveryBoyDto updateDeliveryBoyStatus(Long id, UpdateDeliveryBoyStatusRequest req) {
        DeliveryBoy boy = deliveryBoyRepository.findByIdWithLock(id)
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy not found."));

        if (req.active() != null) {
            if (!req.active() && hasActiveAssignments(boy.getId())) {
                throw new ConflictException("Cannot deactivate delivery boy while active deliveries exist. Reassign them first.");
            }
            boy.setActive(req.active());
            if (!req.active()) {
                boy.setAvailabilityStatus(AvailabilityStatus.OFFLINE);
            } else if (boy.getAvailabilityStatus() == AvailabilityStatus.OFFLINE && req.availabilityStatus() == null) {
                boy.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
            }
        }

        if (req.availabilityStatus() != null) {
            if (!boy.isActive() && req.availabilityStatus() != AvailabilityStatus.OFFLINE) {
                throw new BadRequestException("Inactive delivery boy cannot be marked as " + req.availabilityStatus());
            }
            if (req.availabilityStatus() == AvailabilityStatus.AVAILABLE && hasActiveAssignments(boy.getId())) {
                throw new ConflictException("Cannot mark as AVAILABLE while active deliveries are assigned.");
            }
            boy.setAvailabilityStatus(req.availabilityStatus());
        }

        return DeliveryBoyDto.from(deliveryBoyRepository.save(boy));
    }

    @Transactional
    public void deleteDeliveryBoy(Long id) {
        DeliveryBoy boy = deliveryBoyRepository.findByIdWithLock(id)
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy not found."));

        if (hasActiveAssignments(boy.getId())) {
            throw new ConflictException("Cannot delete delivery boy with active assigned deliveries. Reassign or complete them first.");
        }
        if (assignmentRepository.countByDeliveryBoyId(boy.getId()) > 0) {
            throw new ConflictException("Delivery boy has historical delivery records and cannot be deleted. Deactivate the account instead.");
        }

        Long userId = boy.getUserId();
        deliveryBoyRepository.delete(boy);
        if (userId != null) {
            userRepository.findById(userId).ifPresent(userRepository::delete);
        }
    }

    // -------------------------------------------------------------------------
    // Assignment Logic (Atomic, Fair Round-Robin + Least-Active with Locking)
    // -------------------------------------------------------------------------

    /**
     * Automatically assigns one active & available delivery boy to an accepted order.
     * Uses pessimistic write locking to prevent concurrent double assignment.
     *
     * @return Optional containing the assigned DeliveryBoy, or empty if none are available.
     */
    @Transactional
    public Optional<DeliveryBoy> autoAssignDeliveryBoy(Order order, User adminUser) {
        if (order.getOrderStatus() == OrderStatus.PENDING
                || NON_ASSIGNABLE_ORDER_STATUSES.contains(order.getOrderStatus())) {
            return Optional.empty();
        }

        // Prevent duplicate active assignment for the same order
        Optional<DeliveryAssignment> existingActive = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(order.getId(), ACTIVE_ASSIGNMENT_STATUSES);
        if (existingActive.isPresent()) {
            return Optional.of(existingActive.get().getDeliveryBoy());
        }

        List<DeliveryBoy> candidates = deliveryBoyRepository
                .findAvailableForAssignmentWithLock(AvailabilityStatus.AVAILABLE);

        DeliveryBoy chosen = candidates.stream()
                .filter(DeliveryBoy::isActive)
                .filter(d -> d.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE)
                .filter(d -> !hasActiveAssignments(d.getId()))
                .findFirst()
                .orElse(null);

        if (chosen == null) {
            return Optional.empty();
        }

        return Optional.of(performAssignment(order, chosen, "Automatically assigned on order acceptance", adminUser));
    }

    /**
     * Assigns an AVAILABLE delivery boy, or if none are free, assigns the active delivery boy
     * handling an earlier order so the 2nd order is queued onto them and their name is shown.
     */
    @Transactional
    public Optional<DeliveryBoy> assignAvailableOrBusyDeliveryBoy(Order order, User adminUser) {
        Optional<DeliveryBoy> available = autoAssignDeliveryBoy(order, adminUser);
        if (available.isPresent()) {
            return available;
        }
        if (order.getOrderStatus() == OrderStatus.PENDING
                || NON_ASSIGNABLE_ORDER_STATUSES.contains(order.getOrderStatus())) {
            return Optional.empty();
        }

        List<DeliveryBoy> busyCandidates = deliveryBoyRepository.findActiveForAssignmentWithLock(
                List.of(AvailabilityStatus.ASSIGNED, AvailabilityStatus.ON_DELIVERY)
        );
        DeliveryBoy chosen = busyCandidates.stream()
                .filter(DeliveryBoy::isActive)
                .findFirst()
                .orElse(null);
        if (chosen == null) {
            return Optional.empty();
        }

        return Optional.of(performAssignment(
                order,
                chosen,
                "Assigned as next delivery while rider is on active order",
                adminUser
        ));
    }

    @Transactional
    public OrderDeliveryDetailsDto manuallyAssignDeliveryBoy(Long orderId, AssignDeliveryBoyRequest req, User adminUser) {
        Order order = orderRepository.findByIdWithLock(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        if (order.getOrderStatus() == OrderStatus.PENDING) {
            throw new BadRequestException("Restaurant must accept the order before assigning a delivery boy.");
        }

        if (NON_ASSIGNABLE_ORDER_STATUSES.contains(order.getOrderStatus())) {
            throw new BadRequestException("Cannot assign a delivery boy to a " + order.getOrderStatus() + " order.");
        }

        // Check for duplicate active assignment
        if (order.getAssignedDeliveryBoyId() != null
                || assignmentRepository.existsByOrderIdAndAssignmentStatusIn(orderId, ACTIVE_ASSIGNMENT_STATUSES)) {
            throw new ConflictException("Order already has an active delivery boy assigned. Use reassign instead.");
        }

        DeliveryBoy chosen;
        if (req == null || req.deliveryBoyId() == null) {
            chosen = deliveryBoyRepository.findAvailableForAssignmentWithLock(AvailabilityStatus.AVAILABLE)
                    .stream()
                    .filter(DeliveryBoy::isActive)
                    .filter(d -> !hasActiveAssignments(d.getId()))
                    .findFirst()
                    .orElseThrow(() -> new ConflictException("No delivery boy available. Please try again later."));
        } else {
            chosen = deliveryBoyRepository.findByIdWithLock(req.deliveryBoyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected delivery boy not found."));
            if (!chosen.isActive()) {
                throw new BadRequestException("Cannot assign an inactive delivery boy.");
            }
            if (chosen.getAvailabilityStatus() == AvailabilityStatus.OFFLINE) {
                throw new ConflictException("Selected delivery boy is currently OFFLINE.");
            }
        }

        String note = (req != null && req.notes() != null && !req.notes().isBlank())
                ? req.notes().trim()
                : "Manually assigned by admin";
        performAssignment(order, chosen, note, adminUser);

        return buildOrderDeliveryDetails(order);
    }

    @Transactional
    public OrderDeliveryDetailsDto reassignDeliveryBoy(Long orderId, ReassignDeliveryBoyRequest req, User adminUser) {
        Order order = orderRepository.findByIdWithLock(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        if (order.getOrderStatus() == OrderStatus.PENDING) {
            throw new BadRequestException("Restaurant must accept the order before assigning a delivery boy.");
        }

        if (NON_ASSIGNABLE_ORDER_STATUSES.contains(order.getOrderStatus())) {
            throw new BadRequestException("Cannot reassign delivery boy for a " + order.getOrderStatus() + " order.");
        }

        DeliveryBoy newBoy = deliveryBoyRepository.findByIdWithLock(req.deliveryBoyId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected delivery boy not found."));

        if (!newBoy.isActive()) {
            throw new BadRequestException("Cannot assign an inactive delivery boy.");
        }

        Optional<DeliveryAssignment> currentOpt = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(orderId, ACTIVE_ASSIGNMENT_STATUSES);

        if (currentOpt.isPresent() && currentOpt.get().getDeliveryBoy().getId().equals(newBoy.getId())) {
            throw new ConflictException("Order is already assigned to " + newBoy.getName() + ".");
        }

        if (newBoy.getAvailabilityStatus() != AvailabilityStatus.AVAILABLE || hasActiveAssignments(newBoy.getId())) {
            throw new ConflictException("Selected delivery boy is currently not available (" + newBoy.getAvailabilityStatus() + ").");
        }

        Instant now = Instant.now();
        if (currentOpt.isPresent()) {
            DeliveryAssignment prevAssignment = currentOpt.get();
            prevAssignment.setAssignmentStatus(AssignmentStatus.REASSIGNED);
            prevAssignment.setReleasedAt(now);
            prevAssignment.setNotes("Reassigned to " + newBoy.getName());
            assignmentRepository.save(prevAssignment);

            DeliveryBoy oldBoy = deliveryBoyRepository.findByIdWithLock(prevAssignment.getDeliveryBoy().getId()).orElse(null);
            if (oldBoy != null) {
                releaseRiderIfNoActiveDeliveries(oldBoy);
                createNotification(
                        oldBoy.getUserId(),
                        Role.DELIVERY_BOY.name(),
                        order,
                        "Order Reassigned",
                        "Order #" + order.getOrderNumber() + " has been reassigned to another delivery partner.",
                        "ORDER_REASSIGNED"
                );
            }
        }

        String note = (req.notes() != null && !req.notes().isBlank())
                ? req.notes().trim()
                : "Reassigned by admin to " + newBoy.getName();

        performAssignment(order, newBoy, note, adminUser);
        return buildOrderDeliveryDetails(order);
    }

    @Transactional
    public void releaseAssignmentForOrder(Order order, AssignmentStatus releaseStatus, String note, User changedBy) {
        Optional<DeliveryAssignment> activeOpt = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(order.getId(), ACTIVE_ASSIGNMENT_STATUSES);
        if (activeOpt.isEmpty()) {
            return;
        }

        DeliveryAssignment assignment = activeOpt.get();
        Instant now = Instant.now();
        assignment.setAssignmentStatus(releaseStatus);
        if (releaseStatus == AssignmentStatus.COMPLETED) {
            assignment.setCompletedAt(now);
        } else {
            assignment.setReleasedAt(now);
        }
        if (note != null && !note.isBlank()) {
            assignment.setNotes(note);
        }
        assignmentRepository.save(assignment);

        DeliveryBoy boy = deliveryBoyRepository.findByIdWithLock(assignment.getDeliveryBoy().getId()).orElse(null);
        if (boy != null) {
            if (releaseStatus == AssignmentStatus.COMPLETED) {
                boy.setCompletedDeliveriesCount(boy.getCompletedDeliveriesCount() + 1);
            }
            releaseRiderIfNoActiveDeliveries(boy);
            if (releaseStatus == AssignmentStatus.COMPLETED && boy.isActive() && boy.getAvailabilityStatus() == AvailabilityStatus.AVAILABLE) {
                autoAssignNextWaitingOrder(boy);
            }
        }
    }

    @Transactional
    public void syncDeliveryStateOnOrderStatusChange(Order order, OrderStatus previousStatus, OrderStatus newStatus, User changedBy, String note) {
        recordStatusHistory(order, resolveAssignedDeliveryBoy(order).orElse(null), previousStatus, newStatus, changedBy, note);

        if (newStatus == OrderStatus.PICKED_UP || newStatus == OrderStatus.OUT_FOR_DELIVERY) {
            assignmentRepository.findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(order.getId(), ACTIVE_ASSIGNMENT_STATUSES)
                    .ifPresent(assignment -> {
                        assignment.setAssignmentStatus(AssignmentStatus.ON_DELIVERY);
                        assignmentRepository.save(assignment);
                        deliveryBoyRepository.findByIdWithLock(assignment.getDeliveryBoy().getId()).ifPresent(boy -> {
                            boy.setAvailabilityStatus(AvailabilityStatus.ON_DELIVERY);
                            deliveryBoyRepository.save(boy);
                        });
                    });
        } else if (newStatus == OrderStatus.COMPLETED) {
            releaseAssignmentForOrder(order, AssignmentStatus.COMPLETED, note != null ? note : "Order delivered and completed", changedBy);
        } else if (newStatus == OrderStatus.CANCELLED || newStatus == OrderStatus.REJECTED) {
            releaseAssignmentForOrder(order, AssignmentStatus.CANCELLED, note != null ? note : "Order " + newStatus.name().toLowerCase(), changedBy);
        }
    }

    private DeliveryBoy performAssignment(Order order, DeliveryBoy boy, String note, User adminUser) {
        Instant now = Instant.now();
        OrderStatus previousStatus = order.getOrderStatus();

        DeliveryAssignment assignment = new DeliveryAssignment();
        assignment.setOrder(order);
        assignment.setDeliveryBoy(boy);
        assignment.setAssignedAt(now);
        assignment.setAssignmentStatus(
                order.getOrderStatus() == OrderStatus.OUT_FOR_DELIVERY
                        ? AssignmentStatus.ON_DELIVERY
                        : AssignmentStatus.ASSIGNED
        );
        assignment.setNotes(note);
        assignmentRepository.save(assignment);

        boy.setActiveDeliveryCount(boy.getActiveDeliveryCount() + 1);
        boy.setLastAssignedAt(now);
        if (boy.getAvailabilityStatus() != AvailabilityStatus.ON_DELIVERY) {
            boy.setAvailabilityStatus(
                    order.getOrderStatus() == OrderStatus.OUT_FOR_DELIVERY
                            ? AvailabilityStatus.ON_DELIVERY
                            : AvailabilityStatus.ASSIGNED
            );
        }
        DeliveryBoy savedBoy = deliveryBoyRepository.save(boy);

        order.setAssignedDeliveryBoyId(savedBoy.getId());
        order.setAssignedAt(now);
        if (previousStatus == OrderStatus.ACCEPTED || previousStatus == OrderStatus.WAITING_FOR_DELIVERY_BOY) {
            order.setOrderStatus(OrderStatus.DELIVERY_BOY_ASSIGNED);
        }
        orderRepository.save(order);

        recordStatusHistory(order, savedBoy, previousStatus, order.getOrderStatus(), adminUser,
                "Delivery boy assigned: " + savedBoy.getName() + " (" + savedBoy.getMobileNumber() + ")");

        if (previousStatus == OrderStatus.ACCEPTED || previousStatus == OrderStatus.WAITING_FOR_DELIVERY_BOY) {
            // Send order confirmation to customer only after successful delivery boy assignment
            String customerMessage = "Your Order Has Been Confirmed! 🎉\n\n"
                    + "Good news! Your order has been accepted by Chourasiya-Chinese Restaurant.\n\n"
                    + "A delivery partner has been assigned to your order.\n\n"
                    + "Delivery Boy: " + savedBoy.getName() + "\n\n"
                    + "Your order is now being prepared.";

            createNotification(
                    order.getUserId(),
                    Role.CUSTOMER.name(),
                    order,
                    "Your Order Has Been Confirmed! 🎉",
                    customerMessage,
                    "ORDER_ACCEPTED"
            );
        } else {
            // Notify customer on reassignment after initial assignment
            createNotification(
                    order.getUserId(),
                    Role.CUSTOMER.name(),
                    order,
                    "Delivery Partner Updated",
                    "Delivery partner for your order #" + order.getOrderNumber() + " is now "
                            + savedBoy.getName() + " (" + savedBoy.getMobileNumber() + ").",
                    "DELIVERY_BOY_ASSIGNED"
            );
        }

        // Always send location + proper address to the delivery boy immediately on assignment
        createNotification(
                savedBoy.getUserId(),
                Role.DELIVERY_BOY.name(),
                order,
                "New Delivery Assigned",
                buildDeliveryBoyLocationMessage(order, "New Delivery Assigned"),
                "NEW_DELIVERY_ASSIGNMENT"
        );

        broadcastDeliveryBoyAssignment(savedBoy.getId(), order, "NEW_DELIVERY_ASSIGNMENT");
        broadcastOrderUpdated(order);
        return savedBoy;
    }

    /**
     * Validates that an order has an active delivery boy assignment before admin acceptance.
     */
    @Transactional(readOnly = true)
    public DeliveryBoy requireAssignedDeliveryBoyForAcceptance(Order order) {
        if (order.getAssignedDeliveryBoyId() == null) {
            throw new BadRequestException("Please assign an available delivery boy before accepting the order.");
        }
        Optional<DeliveryAssignment> activeOpt = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(order.getId(), ACTIVE_ASSIGNMENT_STATUSES);
        if (activeOpt.isEmpty()) {
            throw new BadRequestException("Please assign an available delivery boy before accepting the order.");
        }
        return activeOpt.get().getDeliveryBoy();
    }

    /**
     * Sends customer confirmation and delivery boy assignment notifications once an order is accepted.
     */
    @Transactional
    public void notifyOrderAccepted(Order order, DeliveryBoy boy, User adminUser) {
        recordStatusHistory(
                order,
                boy,
                OrderStatus.PENDING,
                OrderStatus.ACCEPTED,
                adminUser,
                "Order accepted by restaurant with delivery boy: " + boy.getName()
        );

        String customerMessage = "Your Order Has Been Confirmed! 🎉\n\n"
                + "Good news! Your order has been accepted by Chourasiya-Chinese Restaurant.\n\n"
                + "A delivery partner has been assigned to your order.\n\n"
                + "Delivery Boy: " + boy.getName() + "\n\n"
                + "Your order is now being prepared.";

        createNotification(
                order.getUserId(),
                Role.CUSTOMER.name(),
                order,
                "Your Order Has Been Confirmed! 🎉",
                customerMessage,
                "ORDER_ACCEPTED"
        );

        createNotification(
                boy.getUserId(),
                Role.DELIVERY_BOY.name(),
                order,
                "Order Confirmed - Delivery Ready",
                buildDeliveryBoyLocationMessage(order, "Order Confirmed"),
                "ORDER_CONFIRMED"
        );

        broadcastDeliveryBoyAssignment(boy.getId(), order, "ORDER_CONFIRMED");
    }

    private void releaseRiderIfNoActiveDeliveries(DeliveryBoy boy) {
        long activeCount = assignmentRepository.countActiveByDeliveryBoyId(boy.getId(), ACTIVE_ASSIGNMENT_STATUSES);
        boy.setActiveDeliveryCount((int) activeCount);
        if (activeCount == 0) {
            boy.setAvailabilityStatus(boy.isActive() ? AvailabilityStatus.AVAILABLE : AvailabilityStatus.OFFLINE);
        }
        deliveryBoyRepository.save(boy);
    }

    // -------------------------------------------------------------------------
    // Order Delivery Details & Customer Consent
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public OrderDeliveryDetailsDto getAdminOrderDeliveryDetails(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));
        return buildOrderDeliveryDetails(order);
    }

    @Transactional(readOnly = true)
    public OrderDeliveryDetailsDto getCustomerOrderDeliveryDetails(Long orderId, User authenticatedUser) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));
        enforceCustomerOrderOwnership(order, authenticatedUser);
        return buildOrderDeliveryDetails(order);
    }

    // -------------------------------------------------------------------------
    // Delivery Boy Portal APIs (Strictly Scoped to Authenticated Rider)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public DeliveryBoyDto getCurrentDeliveryBoyProfile(User authenticatedUser) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        return DeliveryBoyDto.from(boy);
    }

    @Transactional(readOnly = true)
    public List<DeliveryOrderDto> getDeliveryBoyOrders(User authenticatedUser, boolean includeCompleted) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        List<DeliveryAssignment> assignments = includeCompleted
                ? assignmentRepository.findByDeliveryBoyIdOrderByAssignedAtDesc(boy.getId())
                : assignmentRepository.findByDeliveryBoyIdAndAssignmentStatusInOrderByAssignedAtDesc(
                        boy.getId(), ACTIVE_ASSIGNMENT_STATUSES);
        return assignments.stream().map(a -> DeliveryOrderDto.from(a, setting)).toList();
    }

    @Transactional(readOnly = true)
    public DeliveryOrderDto getDeliveryBoyOrderById(User authenticatedUser, Long orderId) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        DeliveryAssignment assignment = assignmentRepository
                .findFirstByOrderIdOrderByAssignedAtDesc(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Assigned order not found."));

        if (!assignment.getDeliveryBoy().getId().equals(boy.getId())) {
            throw new AccessDeniedException("You are not authorized to view another delivery boy's order.");
        }

        return DeliveryOrderDto.from(assignment, restaurantService.getOrCreateSetting());
    }

    @Transactional
    public DeliveryOrderDto updateDeliveryBoyOrderStatus(
            User authenticatedUser,
            Long orderId,
            UpdateDeliveryOrderStatusRequest req
    ) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        DeliveryAssignment assignment = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(orderId, ACTIVE_ASSIGNMENT_STATUSES)
                .orElseThrow(() -> new ResourceNotFoundException("No active assignment found for this order."));

        if (!assignment.getDeliveryBoy().getId().equals(boy.getId())) {
            throw new AccessDeniedException("You are not authorized to update another delivery boy's order.");
        }

        OrderStatus newStatus = req.status();
        if (!DELIVERY_BOY_ALLOWED_STATUSES.contains(newStatus)) {
            throw new BadRequestException("Delivery partners can only update status to PREPARING, READY, OUT_FOR_DELIVERY, or COMPLETED.");
        }

        Order order = assignment.getOrder();
        OrderStatus previousStatus = order.getOrderStatus();
        order.setOrderStatus(newStatus);
        orderRepository.save(order);

        String note = (req.note() != null && !req.note().isBlank())
                ? req.note().trim()
                : "Status updated by delivery partner " + boy.getName();

        syncDeliveryStateOnOrderStatusChange(order, previousStatus, newStatus, authenticatedUser, note);

        // Notify customer
        createNotification(
                order.getUserId(),
                Role.CUSTOMER.name(),
                order,
                "Order Status Updated",
                "Your order #" + order.getOrderNumber() + " is now " + newStatus.name().replace('_', ' ') + ".",
                "ORDER_STATUS_UPDATED"
        );

        broadcastOrderUpdated(order);

        DeliveryAssignment refreshed = assignmentRepository.findById(assignment.getId()).orElse(assignment);
        return DeliveryOrderDto.from(refreshed, restaurantService.getOrCreateSetting());
    }

    @Transactional
    public DeliveryBoyDto updateOwnAvailability(User authenticatedUser, AvailabilityStatus status) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        if (status != AvailabilityStatus.AVAILABLE && status != AvailabilityStatus.OFFLINE) {
            throw new BadRequestException("You can only switch between AVAILABLE and OFFLINE.");
        }
        if (status == AvailabilityStatus.AVAILABLE && hasActiveAssignments(boy.getId())) {
            throw new ConflictException("Complete your active delivery before marking yourself AVAILABLE.");
        }
        if (!boy.isActive() && status == AvailabilityStatus.AVAILABLE) {
            throw new BadRequestException("Your account is currently deactivated by the admin.");
        }
        boy.setAvailabilityStatus(status);
        DeliveryBoy saved = deliveryBoyRepository.save(boy);
        if (status == AvailabilityStatus.AVAILABLE) {
            autoAssignNextWaitingOrder(saved);
        }
        return DeliveryBoyDto.from(saved);
    }

    // -------------------------------------------------------------------------
    // Smart Availability ETA, Accept/Reject & Automatic Next-Order Assignment
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public boolean isAnyDeliveryBoyAvailableNow() {
        return deliveryBoyRepository
                .findByActiveTrueAndAvailabilityStatusOrderByLastAssignedAtAscCompletedDeliveriesCountAscIdAsc(
                        AvailabilityStatus.AVAILABLE)
                .stream()
                .anyMatch(d -> !hasActiveAssignments(d.getId()));
    }

    @Transactional(readOnly = true)
    public Optional<NextAvailableRiderEta> findNextAvailableDeliveryBoyEta() {
        if (isAnyDeliveryBoyAvailableNow()) {
            return Optional.empty();
        }
        List<DeliveryAssignment> active = assignmentRepository
                .findByAssignmentStatusInOrderByAssignedAtAsc(ACTIVE_ASSIGNMENT_STATUSES);
        if (active.isEmpty()) {
            return Optional.empty();
        }
        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        Instant now = Instant.now();

        return active.stream()
                .filter(a -> a.getDeliveryBoy() != null && a.getDeliveryBoy().isActive())
                .map(a -> computeEtaForAssignment(a, setting, now))
                .min(Comparator.comparing(NextAvailableRiderEta::estimatedAvailableAt));
    }

    private NextAvailableRiderEta computeEtaForAssignment(DeliveryAssignment assignment, RestaurantSetting setting, Instant now) {
        Order order = assignment.getOrder();
        int totalEstimatedMinutes = 20;
        if (order != null && order.getEstimatedDeliveryMinutes() != null && order.getEstimatedDeliveryMinutes() > 0) {
            totalEstimatedMinutes = order.getEstimatedDeliveryMinutes();
        } else if (order != null && setting != null
                && setting.getRestaurantLatitude() != null && setting.getRestaurantLongitude() != null
                && order.getLatitude() != null && order.getLongitude() != null) {
            double km = DeliveryDistanceCalculator.calculateDistanceKm(
                    setting.getRestaurantLatitude(), setting.getRestaurantLongitude(),
                    order.getLatitude(), order.getLongitude());
            totalEstimatedMinutes = (int) Math.max(12, Math.min(35, Math.round(12 + km * 4.0)));
        }

        if (order != null && (order.getOrderStatus() == OrderStatus.OUT_FOR_DELIVERY
                || order.getOrderStatus() == OrderStatus.PICKED_UP)) {
            totalEstimatedMinutes = Math.max(8, (int) Math.round(totalEstimatedMinutes * 0.65));
        }

        Instant baseTime = assignment.getAssignedAt() != null ? assignment.getAssignedAt() : now;
        Instant expectedAt = baseTime.plus(Duration.ofMinutes(totalEstimatedMinutes));
        long remainingSeconds = Duration.between(now, expectedAt).getSeconds();
        int remainingMinutes = (int) Math.max(5, Math.ceil(remainingSeconds / 60.0));
        if (remainingSeconds < 300) {
            expectedAt = now.plus(Duration.ofMinutes(remainingMinutes));
        }

        DeliveryBoy boy = assignment.getDeliveryBoy();
        return new NextAvailableRiderEta(
                boy.getId(),
                boy.getName(),
                remainingMinutes,
                expectedAt
        );
    }

    @Transactional
    public DeliveryOrderDto acceptAssignedOrder(User authenticatedUser, Long orderId) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        DeliveryAssignment assignment = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(orderId, ACTIVE_ASSIGNMENT_STATUSES)
                .orElseThrow(() -> new ResourceNotFoundException("No active assignment found for this order."));

        if (!assignment.getDeliveryBoy().getId().equals(boy.getId())) {
            throw new AccessDeniedException("You are not authorized to accept another delivery boy's order.");
        }

        Order order = assignment.getOrder();
        if (assignment.getAssignmentStatus() == AssignmentStatus.PENDING_ACCEPTANCE) {
            assignment.setAssignmentStatus(AssignmentStatus.ASSIGNED);
            assignment.setResponseDeadlineAt(null);
            assignmentRepository.save(assignment);

            OrderStatus previousStatus = order.getOrderStatus();
            if (previousStatus == OrderStatus.PENDING) {
                order.setOrderStatus(OrderStatus.DELIVERY_BOY_ASSIGNED);
                orderRepository.save(order);
            }
            recordStatusHistory(order, boy, previousStatus, order.getOrderStatus(), authenticatedUser,
                    "Delivery partner " + boy.getName() + " accepted the delivery assignment.");

            createNotification(
                    order.getUserId(),
                    Role.CUSTOMER.name(),
                    order,
                    "Delivery Partner Assigned",
                    "Your order has been confirmed! A delivery partner (" + boy.getName() + ") has been assigned to your order.",
                    "DELIVERY_BOY_ASSIGNED"
            );
            broadcastOrderUpdated(order);
        }

        return DeliveryOrderDto.from(assignment, restaurantService.getOrCreateSetting());
    }

    @Transactional
    public void rejectAssignedOrder(User authenticatedUser, Long orderId, String reason) {
        DeliveryBoy boy = requireDeliveryBoyForUser(authenticatedUser);
        DeliveryAssignment assignment = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(orderId, ACTIVE_ASSIGNMENT_STATUSES)
                .orElseThrow(() -> new ResourceNotFoundException("No active assignment found for this order."));

        if (!assignment.getDeliveryBoy().getId().equals(boy.getId())) {
            throw new AccessDeniedException("You are not authorized to reject another delivery boy's order.");
        }

        String note = (reason != null && !reason.isBlank())
                ? "Rejected by " + boy.getName() + ": " + reason.trim()
                : "Rejected by delivery partner " + boy.getName();
        handleRejectedOrTimedOutAssignment(assignment, boy, authenticatedUser, note);
    }

    @Transactional
    public int reassignTimedOutAssignments() {
        List<DeliveryAssignment> timedOut = assignmentRepository
                .findByAssignmentStatusAndResponseDeadlineAtBefore(AssignmentStatus.PENDING_ACCEPTANCE, Instant.now());
        if (timedOut.isEmpty()) {
            return 0;
        }
        int processed = 0;
        for (DeliveryAssignment assignment : timedOut) {
            DeliveryBoy boy = deliveryBoyRepository.findByIdWithLock(assignment.getDeliveryBoy().getId()).orElse(null);
            if (boy != null) {
                handleRejectedOrTimedOutAssignment(
                        assignment,
                        boy,
                        null,
                        "Auto-reassigned: delivery partner " + boy.getName() + " did not respond in time."
                );
                processed++;
            }
        }
        return processed;
    }

    private void handleRejectedOrTimedOutAssignment(
            DeliveryAssignment assignment,
            DeliveryBoy boy,
            User changedBy,
            String note
    ) {
        Instant now = Instant.now();
        Order order = assignment.getOrder();

        assignment.setAssignmentStatus(AssignmentStatus.REJECTED);
        assignment.setReleasedAt(now);
        assignment.setResponseDeadlineAt(null);
        assignment.setNotes(note);
        assignmentRepository.save(assignment);

        DeliveryBoy lockedBoy = deliveryBoyRepository.findByIdWithLock(boy.getId()).orElse(boy);
        releaseRiderIfNoActiveDeliveries(lockedBoy);

        order.setAssignedDeliveryBoyId(null);
        order.setAssignedAt(null);
        orderRepository.save(order);

        recordStatusHistory(order, lockedBoy, order.getOrderStatus(), order.getOrderStatus(), changedBy, note);

        // Try to find another available delivery boy who has not rejected this order
        DeliveryBoy replacement = deliveryBoyRepository
                .findAvailableForAssignmentWithLock(AvailabilityStatus.AVAILABLE)
                .stream()
                .filter(DeliveryBoy::isActive)
                .filter(d -> !d.getId().equals(lockedBoy.getId()))
                .filter(d -> !hasActiveAssignments(d.getId()))
                .filter(d -> !assignmentRepository.existsByOrderIdAndDeliveryBoyIdAndAssignmentStatus(
                        order.getId(), d.getId(), AssignmentStatus.REJECTED))
                .findFirst()
                .orElse(null);

        if (replacement != null) {
            assignOrderWithPendingAcceptance(order, replacement, "Auto-assigned after previous rider declined/timed out");
        } else {
            broadcastOrderUpdated(order);
        }
    }

    @Transactional
    public Optional<Order> autoAssignNextWaitingOrder(DeliveryBoy freedBoy) {
        if (freedBoy == null || !freedBoy.isActive()
                || freedBoy.getAvailabilityStatus() != AvailabilityStatus.AVAILABLE
                || hasActiveAssignments(freedBoy.getId())) {
            return Optional.empty();
        }

        List<Order> waitingOrders = orderRepository
                .findByAssignedDeliveryBoyIdIsNullAndOrderStatusInOrderByCreatedAtAsc(WAITING_ORDER_STATUSES);

        for (Order candidate : waitingOrders) {
            if (assignmentRepository.existsByOrderIdAndAssignmentStatusIn(candidate.getId(), ACTIVE_ASSIGNMENT_STATUSES)) {
                continue;
            }
            if (assignmentRepository.existsByOrderIdAndDeliveryBoyIdAndAssignmentStatus(
                    candidate.getId(), freedBoy.getId(), AssignmentStatus.REJECTED)) {
                continue;
            }
            assignOrderWithPendingAcceptance(candidate, freedBoy, "Automatically assigned next pending order");
            return Optional.of(candidate);
        }
        return Optional.empty();
    }

    private void assignOrderWithPendingAcceptance(Order order, DeliveryBoy boy, String note) {
        Instant now = Instant.now();
        OrderStatus previousStatus = order.getOrderStatus();

        DeliveryAssignment assignment = new DeliveryAssignment();
        assignment.setOrder(order);
        assignment.setDeliveryBoy(boy);
        assignment.setAssignedAt(now);
        assignment.setAssignmentStatus(AssignmentStatus.PENDING_ACCEPTANCE);
        assignment.setResponseDeadlineAt(now.plusSeconds(responseTimeoutSeconds));
        assignment.setNotes(note);
        assignmentRepository.save(assignment);

        boy.setActiveDeliveryCount(boy.getActiveDeliveryCount() + 1);
        boy.setLastAssignedAt(now);
        boy.setAvailabilityStatus(AvailabilityStatus.ASSIGNED);
        DeliveryBoy savedBoy = deliveryBoyRepository.save(boy);

        order.setAssignedDeliveryBoyId(savedBoy.getId());
        order.setAssignedAt(now);
        if (previousStatus == OrderStatus.ACCEPTED || previousStatus == OrderStatus.WAITING_FOR_DELIVERY_BOY) {
            order.setOrderStatus(OrderStatus.DELIVERY_BOY_ASSIGNED);
        }
        orderRepository.save(order);

        recordStatusHistory(order, savedBoy, previousStatus, order.getOrderStatus(), null,
                "Auto-assigned to " + savedBoy.getName() + " (awaiting rider acceptance)");

        createNotification(
                savedBoy.getUserId(),
                Role.DELIVERY_BOY.name(),
                order,
                "New Delivery Assigned — Accept or Reject",
                buildDeliveryBoyLocationMessage(order, "New Order Assigned"),
                "NEW_DELIVERY_ASSIGNMENT"
        );
        createNotification(
                order.getUserId(),
                Role.CUSTOMER.name(),
                order,
                "Delivery Partner Assigned",
                "Your order has been confirmed! A delivery partner (" + savedBoy.getName() + ") has been assigned to your order.",
                "DELIVERY_BOY_ASSIGNED"
        );

        broadcastDeliveryBoyAssignment(savedBoy.getId(), order, "NEW_DELIVERY_ASSIGNMENT");
        broadcastOrderUpdated(order);
    }

    // -------------------------------------------------------------------------
    // Notifications
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<NotificationDto> getNotificationsForUser(User user) {
        if (user == null) {
            throw new UnauthorizedException("Authentication required.");
        }
        return notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(NotificationDto::from)
                .toList();
    }

    @Transactional
    public void markNotificationRead(Long notificationId, User user) {
        OrderNotification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        if (user == null || (n.getRecipientUserId() != null && !n.getRecipientUserId().equals(user.getId()) && user.getRole() != Role.ADMIN)) {
            throw new AccessDeniedException("Not authorized.");
        }
        n.setReadFlag(true);
        notificationRepository.save(n);
    }

    // -------------------------------------------------------------------------
    // Helpers & Cleanup
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public Optional<DeliveryBoy> resolveAssignedDeliveryBoy(Order order) {
        if (order.getAssignedDeliveryBoyId() != null) {
            return deliveryBoyRepository.findById(order.getAssignedDeliveryBoyId());
        }
        return assignmentRepository.findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(
                order.getId(), ACTIVE_ASSIGNMENT_STATUSES
        ).map(DeliveryAssignment::getDeliveryBoy);
    }

    @Transactional
    public void cleanupForDeletedOrder(Long orderId) {
        assignmentRepository.findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(orderId, ACTIVE_ASSIGNMENT_STATUSES)
                .ifPresent(active -> {
                    Long boyId = active.getDeliveryBoy().getId();
                    active.setAssignmentStatus(AssignmentStatus.CANCELLED);
                    active.setReleasedAt(Instant.now());
                    assignmentRepository.save(active);
                    deliveryBoyRepository.findByIdWithLock(boyId).ifPresent(this::releaseRiderIfNoActiveDeliveries);
                });
        notificationRepository.deleteByOrderId(orderId);
        historyRepository.deleteByOrderId(orderId);
        assignmentRepository.deleteByOrderId(orderId);
    }

    @Transactional
    public void cleanupOldNotifications(Instant cutoff) {
        notificationRepository.deleteByCreatedAtBefore(cutoff);
    }

    public void recordStatusHistory(
            Order order,
            DeliveryBoy deliveryBoy,
            OrderStatus previousStatus,
            OrderStatus newStatus,
            User changedBy,
            String note
    ) {
        DeliveryStatusHistory h = new DeliveryStatusHistory();
        h.setOrder(order);
        h.setDeliveryBoy(deliveryBoy);
        h.setPreviousStatus(previousStatus != null ? previousStatus.name() : null);
        h.setNewStatus(newStatus.name());
        h.setChangedByRole(changedBy != null ? changedBy.getRole().name() : "SYSTEM");
        h.setChangedByUserId(changedBy != null ? changedBy.getId() : null);
        h.setChangedByName(changedBy != null ? changedBy.getFullName() : "System");
        h.setNote(note);
        historyRepository.save(h);
    }

    public OrderDeliveryDetailsDto buildOrderDeliveryDetails(Order order) {
        Optional<DeliveryAssignment> latestAssignmentOpt = assignmentRepository
                .findFirstByOrderIdAndAssignmentStatusInOrderByAssignedAtDesc(order.getId(), ACTIVE_ASSIGNMENT_STATUSES)
                .or(() -> assignmentRepository.findFirstByOrderIdOrderByAssignedAtDesc(order.getId()));

        DeliveryBoy boy = resolveAssignedDeliveryBoy(order).orElse(null);
        boolean isAssigned = boy != null;

        List<StatusHistoryDto> history = historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(StatusHistoryDto::from)
                .toList();

        List<DeliveryAssignmentDto> assignmentHistory = assignmentRepository.findByOrderIdOrderByAssignedAtDesc(order.getId())
                .stream()
                .map(DeliveryAssignmentDto::from)
                .toList();

        return new OrderDeliveryDetailsDto(
                order.getId(),
                order.getOrderNumber(),
                order.getOrderStatus(),
                order.getCustomerName(),
                order.getCustomerMobile(),
                order.getDeliveryAddress(),
                order.getHouseFlatNumber(),
                order.getAreaLandmark(),
                order.getCity(),
                order.getPinCode(),
                order.getDeliveryInstructions(),
                order.getTotalAmount(),
                order.getEstimatedDeliveryMinutes(),
                isAssigned,
                DeliveryBoySummaryDto.from(boy),
                order.getAssignedAt(),
                latestAssignmentOpt.map(DeliveryAssignment::getAssignmentStatus).orElse(null),
                order.getLatitude(),
                order.getLongitude(),
                history,
                assignmentHistory
        );
    }

    private DeliveryBoy requireDeliveryBoyForUser(User user) {
        if (user == null || user.getRole() != Role.DELIVERY_BOY) {
            throw new AccessDeniedException("Delivery boy authentication required.");
        }
        return deliveryBoyRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy profile not found for this account."));
    }

    private void enforceCustomerOrderOwnership(Order order, User authenticatedUser) {
        if (authenticatedUser == null) {
            throw new UnauthorizedException("Please log in to access order delivery details.");
        }
        if (authenticatedUser.getRole() == Role.ADMIN) {
            return;
        }
        if (order.getUserId() == null || !order.getUserId().equals(authenticatedUser.getId())) {
            throw new AccessDeniedException("You can only access delivery details for your own orders.");
        }
    }

    private boolean hasActiveAssignments(Long deliveryBoyId) {
        return assignmentRepository.existsByDeliveryBoyIdAndAssignmentStatusIn(deliveryBoyId, ACTIVE_ASSIGNMENT_STATUSES);
    }

    private void createNotification(
            Long recipientUserId,
            String recipientRole,
            Order order,
            String title,
            String message,
            String type
    ) {
        OrderNotification n = new OrderNotification();
        n.setRecipientUserId(recipientUserId);
        n.setRecipientRole(recipientRole);
        n.setOrderId(order.getId());
        n.setOrderNumber(order.getOrderNumber());
        n.setTitle(title);
        n.setMessage(message);
        n.setType(type);
        n.setReadFlag(false);
        OrderNotification saved = notificationRepository.save(n);

        try {
            if (recipientUserId != null) {
                messagingTemplate.convertAndSend("/topic/notifications/" + recipientUserId, NotificationDto.from(saved));
            }
        } catch (Exception ignored) {
        }
    }

    private String buildDeliveryBoyLocationMessage(Order order, String prefix) {
        StringBuilder sb = new StringBuilder();
        sb.append(prefix).append(": Order #").append(order.getOrderNumber())
                .append(" for ").append(order.getCustomerName())
                .append(" (").append(order.getCustomerMobile()).append(")")
                .append("\nAddress: ").append(order.getDeliveryAddress());
        if (order.getDeliveryInstructions() != null && !order.getDeliveryInstructions().isBlank()) {
            sb.append("\nInstructions: ").append(order.getDeliveryInstructions().trim());
        }
        String mapsUrl = buildGoogleMapsUrl(order, restaurantService.getOrCreateSetting());
        if (mapsUrl != null) {
            sb.append("\nLocation: ").append(mapsUrl);
        }
        return sb.toString();
    }

    private String buildGoogleMapsUrl(Order order, RestaurantSetting setting) {
        if (order.getLatitude() == null || order.getLongitude() == null) {
            return null;
        }
        return "https://www.google.com/maps/dir/?api=1&destination="
                + order.getLatitude() + "," + order.getLongitude();
    }

    private void broadcastDeliveryBoyAssignment(Long deliveryBoyId, Order order, String eventType) {
        try {
            RestaurantSetting setting = restaurantService.getOrCreateSetting();
            java.util.Map<String, Object> payload = new java.util.HashMap<>();
            payload.put("type", eventType);
            payload.put("orderId", order.getId());
            payload.put("orderNumber", order.getOrderNumber());
            payload.put("orderStatus", order.getOrderStatus().name());
            payload.put("customerName", order.getCustomerName());
            payload.put("customerMobile", order.getCustomerMobile());
            payload.put("deliveryAddress", order.getDeliveryAddress());
            if (order.getHouseFlatNumber() != null) {
                payload.put("houseFlatNumber", order.getHouseFlatNumber());
            }
            if (order.getAreaLandmark() != null) {
                payload.put("areaLandmark", order.getAreaLandmark());
            }
            if (order.getCity() != null) {
                payload.put("city", order.getCity());
            }
            if (order.getPinCode() != null) {
                payload.put("pinCode", order.getPinCode());
            }
            if (order.getDeliveryInstructions() != null) {
                payload.put("deliveryInstructions", order.getDeliveryInstructions());
            }
            if (order.getLatitude() != null && order.getLongitude() != null) {
                payload.put("latitude", order.getLatitude());
                payload.put("longitude", order.getLongitude());
            }
            if (setting != null) {
                payload.put("restaurantLatitude", setting.getRestaurantLatitude());
                payload.put("restaurantLongitude", setting.getRestaurantLongitude());
                payload.put("restaurantAddress", setting.getRestaurantAddress());
                if (setting.getRestaurantLatitude() != null && setting.getRestaurantLongitude() != null
                        && order.getLatitude() != null && order.getLongitude() != null) {
                    double raw = DeliveryDistanceCalculator.calculateDistanceKm(
                            setting.getRestaurantLatitude(), setting.getRestaurantLongitude(),
                            order.getLatitude(), order.getLongitude());
                    payload.put("distanceKm", Math.round(raw * 100.0) / 100.0);
                }
            }
            String mapsUrl = buildGoogleMapsUrl(order, setting);
            if (mapsUrl != null) {
                payload.put("googleMapsUrl", mapsUrl);
            }
            messagingTemplate.convertAndSend(
                    "/topic/delivery-boy/" + deliveryBoyId + "/orders",
                    payload
            );
        } catch (Exception ignored) {
        }
    }

    private void broadcastOrderUpdated(Order order) {
        try {
            DeliveryBoy boy = resolveAssignedDeliveryBoy(order).orElse(null);
            java.util.Map<String, Object> payload = new java.util.HashMap<>();
            payload.put("id", order.getId());
            payload.put("orderNumber", order.getOrderNumber());
            payload.put("orderStatus", order.getOrderStatus().name());
            payload.put("updatedAt", order.getUpdatedAt() != null ? order.getUpdatedAt().toString() : Instant.now().toString());
            if (boy != null) {
                payload.put("assignedDeliveryBoyId", boy.getId());
                payload.put("assignedDeliveryBoyName", boy.getName());
                payload.put("assignedDeliveryBoyMobile", boy.getMobileNumber());
                payload.put("assignedDeliveryBoyWhatsapp", boy.getWhatsappNumber());
                payload.put("assignedDeliveryBoyProfileImage", boy.getProfileImageUrl());
                payload.put("waitingForDeliveryPartner", false);
                if (order.getAssignedAt() != null) {
                    payload.put("assignedAt", order.getAssignedAt().toString());
                }
            } else {
                payload.put("assignedDeliveryBoyId", null);
                payload.put("assignedDeliveryBoyName", null);
                boolean waiting = !NON_ASSIGNABLE_ORDER_STATUSES.contains(order.getOrderStatus())
                        && !isAnyDeliveryBoyAvailableNow();
                payload.put("waitingForDeliveryPartner", waiting);
                if (waiting) {
                    findNextAvailableDeliveryBoyEta().ifPresent(eta -> {
                        payload.put("nextAvailableDeliveryBoyName", eta.deliveryBoyName());
                        payload.put("nextAvailableInMinutes", eta.estimatedMinutes());
                        payload.put("nextAvailableAt", eta.estimatedAvailableAt().toString());
                    });
                }
            }
            messagingTemplate.convertAndSend("/topic/admin/orders", payload);
            messagingTemplate.convertAndSend("/topic/orders/updates", payload);
            messagingTemplate.convertAndSend("/topic/orders/" + order.getOrderNumber(), payload);
        } catch (Exception ignored) {
        }
    }

    // -------------------------------------------------------------------------
    // Admin: Delivery Boy Performance & Delivery Records
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public DeliveryBoyPerformanceSummaryDto getDeliveryBoyPerformanceSummary(
            String range,
            LocalDate startDate,
            LocalDate endDate
    ) {
        DateWindow window = resolveDateWindow(range, startDate, endDate);
        List<DeliveryBoy> allBoys = deliveryBoyRepository.findAllByOrderByCreatedAtDesc();
        List<DeliveryAssignment> allAssignments = assignmentRepository.findAllWithOrderAndDeliveryBoy();

        Map<Long, List<DeliveryAssignment>> assignmentsByBoy = new HashMap<>();
        for (DeliveryAssignment a : allAssignments) {
            if (a.getDeliveryBoy() != null && a.getOrder() != null) {
                assignmentsByBoy.computeIfAbsent(a.getDeliveryBoy().getId(), k -> new ArrayList<>()).add(a);
            }
        }

        List<DeliveryBoyPerformanceRowDto> rows = new ArrayList<>();
        Set<Long> globalDeliveredOrderIds = new LinkedHashSet<>();
        BigDecimal overallDeliveredAmount = BigDecimal.ZERO;
        long overallAssignedOrders = 0;
        long overallPendingOrders = 0;

        for (DeliveryBoy boy : allBoys) {
            List<DeliveryAssignment> boyAssignments = assignmentsByBoy.getOrDefault(boy.getId(), List.of());
            BoyPerformanceStats stats = computeBoyStats(boyAssignments, window);

            rows.add(new DeliveryBoyPerformanceRowDto(
                    boy.getId(),
                    boy.getName(),
                    boy.getMobileNumber(),
                    boy.isActive(),
                    boy.getAvailabilityStatus(),
                    stats.totalAssignedOrders,
                    stats.deliveredByOrderId.size(),
                    stats.pendingOrderIds.size(),
                    stats.totalDeliveredAmount
            ));

            overallAssignedOrders += stats.totalAssignedOrders;
            overallPendingOrders += stats.pendingOrderIds.size();

            for (Map.Entry<Long, DeliveryAssignment> entry : stats.deliveredByOrderId.entrySet()) {
                if (globalDeliveredOrderIds.add(entry.getKey())) {
                    BigDecimal amt = entry.getValue().getOrder().getTotalAmount();
                    if (amt != null) {
                        overallDeliveredAmount = overallDeliveredAmount.add(amt);
                    }
                }
            }
        }

        rows.sort(Comparator
                .comparing(DeliveryBoyPerformanceRowDto::totalDeliveredAmount, Comparator.reverseOrder())
                .thenComparing(DeliveryBoyPerformanceRowDto::deliveredOrders, Comparator.reverseOrder())
                .thenComparing(DeliveryBoyPerformanceRowDto::name, String.CASE_INSENSITIVE_ORDER));

        return new DeliveryBoyPerformanceSummaryDto(
                window.normalizedRange,
                window.startDateStr,
                window.endDateStr,
                overallAssignedOrders,
                globalDeliveredOrderIds.size(),
                overallPendingOrders,
                overallDeliveredAmount,
                rows
        );
    }

    @Transactional(readOnly = true)
    public DeliveryBoyRecordsResponseDto getDeliveryBoyRecords(
            Long deliveryBoyId,
            String range,
            LocalDate startDate,
            LocalDate endDate
    ) {
        DeliveryBoy boy = deliveryBoyRepository.findById(deliveryBoyId)
                .orElseThrow(() -> new ResourceNotFoundException("Delivery boy not found."));

        DateWindow window = resolveDateWindow(range, startDate, endDate);
        List<DeliveryAssignment> boyAssignments = assignmentRepository.findByDeliveryBoyIdWithOrder(deliveryBoyId);
        BoyPerformanceStats stats = computeBoyStats(boyAssignments, window);

        DeliveryBoyPerformanceRowDto summary = new DeliveryBoyPerformanceRowDto(
                boy.getId(),
                boy.getName(),
                boy.getMobileNumber(),
                boy.isActive(),
                boy.getAvailabilityStatus(),
                stats.totalAssignedOrders,
                stats.deliveredByOrderId.size(),
                stats.pendingOrderIds.size(),
                stats.totalDeliveredAmount
        );

        // Deduplicate records by orderId, keeping the most relevant assignment for that order
        Map<Long, DeliveryAssignment> bestAssignmentByOrderId = new LinkedHashMap<>();
        for (DeliveryAssignment a : boyAssignments) {
            Order order = a.getOrder();
            if (order == null) continue;

            boolean isDelivered = isSuccessfullyDelivered(a);
            Instant relevantTime = isDelivered
                    ? (a.getCompletedAt() != null ? a.getCompletedAt() : order.getUpdatedAt())
                    : a.getAssignedAt();

            if (!window.contains(relevantTime)) {
                continue;
            }

            DeliveryAssignment existing = bestAssignmentByOrderId.get(order.getId());
            if (existing == null || assignmentPriority(a) > assignmentPriority(existing)) {
                bestAssignmentByOrderId.put(order.getId(), a);
            }
        }

        List<DeliveryRecordItemDto> records = bestAssignmentByOrderId.values().stream()
                .map(a -> {
                    Order o = a.getOrder();
                    boolean delivered = isSuccessfullyDelivered(a);
                    Instant deliveryDateTime = delivered
                            ? (a.getCompletedAt() != null ? a.getCompletedAt() : o.getUpdatedAt())
                            : a.getAssignedAt();
                    return new DeliveryRecordItemDto(
                            o.getId(),
                            o.getOrderNumber(),
                            o.getCustomerName(),
                            o.getCustomerMobile(),
                            deliveryDateTime,
                            a.getAssignedAt(),
                            a.getCompletedAt(),
                            o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO,
                            o.getOrderStatus(),
                            a.getAssignmentStatus(),
                            resolveDeliveryStatusLabel(o.getOrderStatus(), a.getAssignmentStatus())
                    );
                })
                .sorted(Comparator.comparing(
                        DeliveryRecordItemDto::deliveryDateTime,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .toList();

        return new DeliveryBoyRecordsResponseDto(
                summary,
                window.normalizedRange,
                window.startDateStr,
                window.endDateStr,
                records
        );
    }

    private BoyPerformanceStats computeBoyStats(List<DeliveryAssignment> assignments, DateWindow window) {
        Map<Long, DeliveryAssignment> deliveredByOrderId = new LinkedHashMap<>();
        Set<Long> pendingOrderIds = new LinkedHashSet<>();
        Set<Long> assignedOrderIds = new LinkedHashSet<>();

        for (DeliveryAssignment a : assignments) {
            Order o = a.getOrder();
            if (o == null) continue;

            if (isSuccessfullyDelivered(a)) {
                Instant completedTs = a.getCompletedAt() != null ? a.getCompletedAt() : o.getUpdatedAt();
                if (window.contains(completedTs)) {
                    deliveredByOrderId.putIfAbsent(o.getId(), a);
                    assignedOrderIds.add(o.getId());
                }
            } else if (isPendingDelivery(a)) {
                if (window.contains(a.getAssignedAt())) {
                    pendingOrderIds.add(o.getId());
                    assignedOrderIds.add(o.getId());
                }
            } else {
                if (window.contains(a.getAssignedAt())) {
                    assignedOrderIds.add(o.getId());
                }
            }
        }

        // Ensure an order that is delivered is never also counted as pending
        pendingOrderIds.removeAll(deliveredByOrderId.keySet());

        BigDecimal totalDeliveredAmount = deliveredByOrderId.values().stream()
                .map(a -> a.getOrder().getTotalAmount() != null ? a.getOrder().getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new BoyPerformanceStats(assignedOrderIds.size(), deliveredByOrderId, pendingOrderIds, totalDeliveredAmount);
    }

    private boolean isSuccessfullyDelivered(DeliveryAssignment a) {
        return a.getAssignmentStatus() == AssignmentStatus.COMPLETED
                && a.getOrder() != null
                && a.getOrder().getOrderStatus() == OrderStatus.COMPLETED;
    }

    private boolean isPendingDelivery(DeliveryAssignment a) {
        if (!ACTIVE_ASSIGNMENT_STATUSES.contains(a.getAssignmentStatus()) || a.getOrder() == null) {
            return false;
        }
        OrderStatus s = a.getOrder().getOrderStatus();
        return s != OrderStatus.COMPLETED && s != OrderStatus.REJECTED && s != OrderStatus.CANCELLED;
    }

    private int assignmentPriority(DeliveryAssignment a) {
        if (isSuccessfullyDelivered(a)) return 3;
        if (isPendingDelivery(a)) return 2;
        return 1;
    }

    private String resolveDeliveryStatusLabel(OrderStatus orderStatus, AssignmentStatus assignmentStatus) {
        if (orderStatus == OrderStatus.COMPLETED && assignmentStatus == AssignmentStatus.COMPLETED) {
            return "Delivered";
        }
        if (orderStatus == OrderStatus.REJECTED) return "Rejected";
        if (orderStatus == OrderStatus.CANCELLED) return "Cancelled";
        if (assignmentStatus == AssignmentStatus.REASSIGNED) return "Reassigned";
        if (assignmentStatus == AssignmentStatus.REJECTED) return "Rider Rejected";
        if (orderStatus == OrderStatus.OUT_FOR_DELIVERY) return "Out for Delivery";
        if (orderStatus == OrderStatus.PICKED_UP) return "Picked Up";
        if (assignmentStatus == AssignmentStatus.PENDING_ACCEPTANCE) return "Pending Acceptance";
        if (assignmentStatus == AssignmentStatus.ON_DELIVERY) return "On Delivery";
        if (assignmentStatus == AssignmentStatus.ASSIGNED) return "Assigned";
        return orderStatus != null ? orderStatus.name().replace('_', ' ') : "Unknown";
    }

    private DateWindow resolveDateWindow(String range, LocalDate startDate, LocalDate endDate) {
        ZoneId zone = ZoneId.of("Asia/Kolkata");
        LocalDate today = LocalDate.now(zone);
        String normalized = range == null ? "TODAY" : range.trim().toUpperCase();

        LocalDate effectiveStart;
        LocalDate effectiveEnd;

        switch (normalized) {
            case "ALL":
                return new DateWindow("ALL", null, null, null, null);
            case "YESTERDAY":
                effectiveStart = today.minusDays(1);
                effectiveEnd = today.minusDays(1);
                break;
            case "THIS_WEEK":
                effectiveStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                effectiveEnd = today;
                break;
            case "THIS_MONTH":
                effectiveStart = today.withDayOfMonth(1);
                effectiveEnd = today;
                break;
            case "CUSTOM":
                if (startDate == null || endDate == null) {
                    throw new BadRequestException("Start date and end date are required for custom date range.");
                }
                if (endDate.isBefore(startDate)) {
                    throw new BadRequestException("End date cannot be before start date.");
                }
                effectiveStart = startDate;
                effectiveEnd = endDate;
                break;
            case "TODAY":
            default:
                normalized = "TODAY";
                effectiveStart = today;
                effectiveEnd = today;
                break;
        }

        Instant startInstant = effectiveStart.atStartOfDay(zone).toInstant();
        Instant endInstant = effectiveEnd.plusDays(1).atStartOfDay(zone).toInstant();
        return new DateWindow(
                normalized,
                startInstant,
                endInstant,
                effectiveStart.toString(),
                effectiveEnd.toString()
        );
    }

    private record DateWindow(
            String normalizedRange,
            Instant start,
            Instant end,
            String startDateStr,
            String endDateStr
    ) {
        boolean contains(Instant ts) {
            if (start == null && end == null) {
                return true;
            }
            return ts != null && !ts.isBefore(start) && ts.isBefore(end);
        }
    }

    private record BoyPerformanceStats(
            long totalAssignedOrders,
            Map<Long, DeliveryAssignment> deliveredByOrderId,
            Set<Long> pendingOrderIds,
            BigDecimal totalDeliveredAmount
    ) {}

    private String normalizeOptionalEmail(String email) {
        if (email == null || email.trim().isEmpty()) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    private String trimOrNull(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        return value.trim();
    }
}
