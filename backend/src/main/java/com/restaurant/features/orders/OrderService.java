package com.restaurant.features.orders;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.common.exception.RestaurantClosedException;
import com.restaurant.features.auth.Role;
import com.restaurant.features.auth.User;
import com.restaurant.features.delivery.CustomerAddress;
import com.restaurant.features.delivery.CustomerAddressService;
import com.restaurant.features.delivery.DeliveryEligibilityService;
import com.restaurant.features.deliveryboy.DeliveryBoy;
import com.restaurant.features.deliveryboy.DeliveryBoyService;
import com.restaurant.features.menu.FoodItem;
import com.restaurant.features.menu.FoodItemRepository;
import com.restaurant.features.offers.OfferService;
import com.restaurant.features.offers.dto.OfferDtos.OfferEvaluationDto;
import com.restaurant.features.orders.dto.OrderDtos.*;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantStatusDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class OrderService {

    private static final DateTimeFormatter ORDER_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final AtomicLong ORDER_SEQ = new AtomicLong(System.currentTimeMillis() % 10000);
    private static final Set<OrderStatus> FINAL_STATUSES =
            EnumSet.of(OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.REJECTED);

    private final OrderRepository orderRepository;
    private final OrderArchiveRepository orderArchiveRepository;
    private final FoodItemRepository foodItemRepository;
    private final RestaurantService restaurantService;
    private final DeliveryEligibilityService deliveryEligibilityService;
    private final CustomerAddressService customerAddressService;
    private final DeliveryBoyService deliveryBoyService;
    private final OfferService offerService;
    private final SimpMessagingTemplate messagingTemplate;
    private final int retentionDays;
    private final int expirationHours;

    public OrderService(
            OrderRepository orderRepository,
            OrderArchiveRepository orderArchiveRepository,
            FoodItemRepository foodItemRepository,
            RestaurantService restaurantService,
            DeliveryEligibilityService deliveryEligibilityService,
            CustomerAddressService customerAddressService,
            DeliveryBoyService deliveryBoyService,
            OfferService offerService,
            SimpMessagingTemplate messagingTemplate,
            @Value("${app.monitoring.retention-days:30}") int retentionDays,
            @Value("${app.monitoring.order-expiration-hours:12}") int expirationHours
    ) {
        this.orderRepository = orderRepository;
        this.orderArchiveRepository = orderArchiveRepository;
        this.foodItemRepository = foodItemRepository;
        this.restaurantService = restaurantService;
        this.deliveryEligibilityService = deliveryEligibilityService;
        this.customerAddressService = customerAddressService;
        this.deliveryBoyService = deliveryBoyService;
        this.offerService = offerService;
        this.messagingTemplate = messagingTemplate;
        this.retentionDays = retentionDays;
        this.expirationHours = expirationHours;
    }

    @Transactional
    public OrderDto placeOrder(PlaceOrderRequest req, User authenticatedUser) {
        RestaurantStatusDto liveStatus = restaurantService.getLiveStatus();
        if (!liveStatus.open()) {
            throw new RestaurantClosedException(
                    liveStatus.message() != null
                            ? liveStatus.message()
                            : "Restaurant is currently closed and not accepting orders."
            );
        }

        // Authoritative backend delivery radius validation
        Double deliveryLat = req.latitude();
        Double deliveryLng = req.longitude();
        String deliveryAddressText = req.deliveryAddress().trim();

        if (req.addressId() != null) {
            CustomerAddress savedAddress = customerAddressService.requireOwnedAddress(authenticatedUser, req.addressId());
            deliveryLat = savedAddress.getLatitude();
            deliveryLng = savedAddress.getLongitude();
            if (deliveryAddressText.isBlank()) {
                deliveryAddressText = savedAddress.getAddressLine();
            }
        }

        // Enforce delivery radius validation against the restaurant's configured coordinates
        deliveryEligibilityService.assertDeliveryEligible(deliveryLat, deliveryLng);

        Order order = new Order();
        order.setOrderNumber(generateUniqueOrderNumber());
        order.setUserId(authenticatedUser != null ? authenticatedUser.getId() : null);
        order.setCustomerName(req.customerName().trim());
        order.setCustomerMobile(req.customerMobile().trim());
        order.setDeliveryAddress(deliveryAddressText);
        order.setHouseFlatNumber(trimToNull(req.houseFlatNumber()));
        order.setAreaLandmark(trimToNull(req.areaLandmark()));
        order.setCity(trimToNull(req.city()));
        order.setPinCode(trimToNull(req.pinCode()));
        order.setDeliveryInstructions(
                req.deliveryInstructions() != null && !req.deliveryInstructions().isBlank()
                        ? req.deliveryInstructions().trim()
                        : null
        );
        order.setPaymentMode("COD");
        order.setOrderStatus(OrderStatus.PENDING);
        order.setLatitude(deliveryLat);
        order.setLongitude(deliveryLng);

        BigDecimal total = BigDecimal.ZERO;
        for (PlaceOrderItemRequest itemReq : req.items()) {
            FoodItem foodItem = foodItemRepository.findById(itemReq.foodItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("Food item not found: " + itemReq.foodItemId()));
            if (!foodItem.isAvailable()) {
                throw new BadRequestException("Item '" + foodItem.getName() + "' is currently unavailable.");
            }
            BigDecimal unitPrice = foodItem.getPrice();
            BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(itemReq.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);

            OrderItem item = new OrderItem();
            item.setFoodItemId(foodItem.getId());
            item.setFoodName(foodItem.getName());
            item.setUnitPrice(unitPrice);
            item.setQuantity(itemReq.quantity());
            item.setSubtotal(subtotal);
            order.addItem(item);

            total = total.add(subtotal);
        }

        BigDecimal minimumOrder = liveStatus.minimumOrderAmount() != null
                ? liveStatus.minimumOrderAmount()
                : BigDecimal.ZERO;
        if (total.compareTo(minimumOrder) < 0) {
            throw new BadRequestException(
                    String.format("Minimum order amount is ₹%.2f. Your cart total is ₹%.2f.", minimumOrder, total)
            );
        }

        OfferEvaluationDto offerEval = offerService.evaluateBestOffer(total);
        order.setItemSubtotal(offerEval.itemSubtotal());
        order.setDiscountAmount(offerEval.discountAmount());
        order.setDeliveryCharge(offerEval.deliveryCharge());
        order.setFreeDeliveryDiscount(offerEval.freeDeliveryDiscount());
        order.setAppliedOfferId(offerEval.appliedOfferId());
        order.setAppliedOfferTitle(offerEval.appliedOfferTitle());
        order.setAppliedOfferDetails(offerEval.appliedOfferDetails());
        order.setTotalAmount(offerEval.finalPayableAmount());

        Order saved = orderRepository.save(order);
        OrderDto dto = toEnrichedOrderDto(saved, null);

        broadcastOrderEvent(dto, true);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getMyOrders(User authenticatedUser, String orderNumbersCsv) {
        Map<Long, Order> combined = new LinkedHashMap<>();

        if (authenticatedUser != null) {
            for (Order o : orderRepository.findByUserIdOrderByCreatedAtDesc(authenticatedUser.getId())) {
                combined.put(o.getId(), o);
            }
        }

        if (orderNumbersCsv != null && !orderNumbersCsv.isBlank()) {
            List<String> numbers = Arrays.stream(orderNumbersCsv.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            if (!numbers.isEmpty()) {
                for (Order o : orderRepository.findByOrderNumberInOrderByCreatedAtDesc(numbers)) {
                    combined.put(o.getId(), o);
                }
            }
        }

        return combined.values().stream()
                .sorted(Comparator.comparing(Order::getCreatedAt).reversed())
                .map(o -> toEnrichedOrderDto(o, null))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderById(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));
        return toEnrichedOrderDto(order, null);
    }

    @Transactional(readOnly = true)
    public Page<OrderDto> getAdminOrders(String statusParam, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize);

        Page<Order> result;
        if (statusParam != null && !statusParam.isBlank()) {
            OrderStatus status;
            try {
                status = OrderStatus.valueOf(statusParam.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid order status: " + statusParam);
            }
            result = orderRepository.findByOrderStatusOrderByCreatedAtDesc(status, pageable);
        } else {
            result = orderRepository.findAllByOrderByCreatedAtDesc(pageable);
        }

        return result.map(o -> toEnrichedOrderDto(o, null));
    }

    @Transactional
    public OrderDto updateOrderStatus(Long id, UpdateOrderStatusRequest req) {
        return updateOrderStatus(id, req, null);
    }

    @Transactional
    public OrderDto updateOrderStatus(Long id, UpdateOrderStatusRequest req, User adminUser) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        OrderStatus previousStatus = order.getOrderStatus();
        OrderStatus newStatus = req.status();

        if (newStatus == OrderStatus.ACCEPTED) {
            if (previousStatus != OrderStatus.PENDING) {
                throw new com.restaurant.common.exception.ConflictException(
                        "Order #" + order.getOrderNumber() + " has already been processed (" + previousStatus + ")."
                );
            }
            order.setOrderStatus(OrderStatus.ACCEPTED);
            Order saved = orderRepository.save(order);

            Optional<DeliveryBoy> assignedBoy = deliveryBoyService.assignAvailableOrBusyDeliveryBoy(saved, adminUser);
            if (assignedBoy.isEmpty()) {
                saved.setOrderStatus(OrderStatus.WAITING_FOR_DELIVERY_BOY);
                saved = orderRepository.save(saved);
                deliveryBoyService.recordStatusHistory(
                        saved,
                        null,
                        previousStatus,
                        OrderStatus.WAITING_FOR_DELIVERY_BOY,
                        adminUser,
                        "Order accepted by restaurant; no active delivery boy available (waiting for delivery boy)"
                );
            }

            OrderDto dto = toEnrichedOrderDto(saved, null);
            broadcastOrderEvent(dto, false);
            return dto;
        }

        order.setOrderStatus(newStatus);

        if (newStatus == OrderStatus.REJECTED || newStatus == OrderStatus.CANCELLED) {
            order.setRejectionReason(
                    req.rejectionReason() != null && !req.rejectionReason().isBlank()
                            ? req.rejectionReason().trim()
                            : (newStatus == OrderStatus.CANCELLED ? "Order cancelled" : "Order rejected by restaurant")
            );
        }

        Order saved = orderRepository.save(order);
        deliveryBoyService.syncDeliveryStateOnOrderStatusChange(
                saved,
                previousStatus,
                newStatus,
                adminUser,
                req.rejectionReason()
        );
        saved = orderRepository.findById(saved.getId()).orElse(saved);

        OrderDto dto = toEnrichedOrderDto(saved, null);
        broadcastOrderEvent(dto, false);
        return dto;
    }

    @Transactional
    public OrderDto cancelOrderByCustomer(Long id, String reason, User authenticatedUser) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        if (order.getUserId() != null) {
            boolean isOwner = authenticatedUser != null && order.getUserId().equals(authenticatedUser.getId());
            boolean isAdmin = authenticatedUser != null && authenticatedUser.getRole() == Role.ADMIN;
            if (!isOwner && !isAdmin) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "You are not authorized to cancel this order."
                );
            }
        }

        OrderStatus previousStatus = order.getOrderStatus();
        if (FINAL_STATUSES.contains(previousStatus)) {
            throw new BadRequestException("Order cannot be cancelled because it is already " + previousStatus.name().toLowerCase() + ".");
        }
        if (previousStatus == OrderStatus.OUT_FOR_DELIVERY || previousStatus == OrderStatus.PICKED_UP) {
            throw new BadRequestException("Order is already on the way and cannot be cancelled.");
        }

        String cleanReason = (reason != null && !reason.isBlank()) ? reason.trim() : "Cancelled by customer";
        order.setOrderStatus(OrderStatus.CANCELLED);
        order.setRejectionReason(cleanReason);
        Order saved = orderRepository.save(order);

        deliveryBoyService.syncDeliveryStateOnOrderStatusChange(
                saved,
                previousStatus,
                OrderStatus.CANCELLED,
                authenticatedUser,
                cleanReason
        );
        saved = orderRepository.findById(saved.getId()).orElse(saved);

        OrderDto dto = toEnrichedOrderDto(saved, null);
        broadcastOrderEvent(dto, false);
        return dto;
    }

    public OrderDto toEnrichedOrderDto(Order order, String assignmentMessage) {
        DeliveryBoy boy = deliveryBoyService.resolveAssignedDeliveryBoy(order).orElse(null);
        if (boy == null) {
            boolean waiting = order.getOrderStatus() == OrderStatus.WAITING_FOR_DELIVERY_BOY
                    || (!FINAL_STATUSES.contains(order.getOrderStatus())
                    && order.getOrderStatus() != OrderStatus.PENDING
                    && !deliveryBoyService.isAnyDeliveryBoyAvailableNow());
            var eta = waiting ? deliveryBoyService.findNextAvailableDeliveryBoyEta().orElse(null) : null;
            return OrderDto.from(
                    order,
                    null,
                    null,
                    null,
                    null,
                    assignmentMessage,
                    waiting,
                    eta != null ? eta.deliveryBoyName() : null,
                    eta != null ? eta.estimatedMinutes() : null,
                    eta != null ? eta.estimatedAvailableAt() : null
            );
        }
        return OrderDto.from(
                order,
                boy.getName(),
                boy.getMobileNumber(),
                boy.getWhatsappNumber(),
                boy.getProfileImageUrl(),
                assignmentMessage,
                false,
                null,
                null,
                null
        );
    }

    /**
     * Archives final-status orders older than configured retention days (default 30 days)
     * into order_archive / order_item_archive before deleting them from active tables.
     */
    @Transactional
    public int runRetentionArchival() {
        Instant cutoff = Instant.now().minus(retentionDays, ChronoUnit.DAYS);
        List<Order> eligible = orderRepository.findByOrderStatusInAndCreatedAtBefore(FINAL_STATUSES, cutoff);
        if (eligible.isEmpty()) {
            return 0;
        }

        int archivedCount = 0;
        List<Long> deletedIds = eligible.stream().map(Order::getId).toList();
        for (Order order : eligible) {
            if (!orderArchiveRepository.existsByOrderNumber(order.getOrderNumber())) {
                OrderArchive archive = new OrderArchive();
                archive.setOriginalOrderId(order.getId());
                archive.setOrderNumber(order.getOrderNumber());
                archive.setUserId(order.getUserId());
                archive.setCustomerName(order.getCustomerName());
                archive.setCustomerMobile(order.getCustomerMobile());
                archive.setDeliveryAddress(order.getDeliveryAddress());
                archive.setTotalAmount(order.getTotalAmount());
                archive.setPaymentMode(order.getPaymentMode());
                archive.setOrderStatus(order.getOrderStatus());
                archive.setRejectionReason(order.getRejectionReason());
                archive.setLatitude(order.getLatitude());
                archive.setLongitude(order.getLongitude());
                archive.setOrderCreatedAt(order.getCreatedAt());
                archive.setArchivedAt(Instant.now());

                for (OrderItem item : order.getItems()) {
                    OrderItemArchive itemArchive = new OrderItemArchive();
                    itemArchive.setFoodItemId(item.getFoodItemId());
                    itemArchive.setFoodName(item.getFoodName());
                    itemArchive.setUnitPrice(item.getUnitPrice());
                    itemArchive.setQuantity(item.getQuantity());
                    itemArchive.setSubtotal(item.getSubtotal());
                    archive.addItem(itemArchive);
                }
                orderArchiveRepository.save(archive);
            }
            deliveryBoyService.cleanupForDeletedOrder(order.getId());
            orderRepository.delete(order);
            archivedCount++;
        }

        broadcastCleanupEvent(deletedIds);
        return archivedCount;
    }

    /**
     * Permanently deletes orders (and any archives/notifications) older than retention window (default 2 days / 48 hours).
     */
    @Transactional
    public int cleanupExpiredOrders() {
        Instant cutoff = Instant.now().minus(expirationHours, ChronoUnit.HOURS);
        List<Order> expired = orderRepository.findByCreatedAtBefore(cutoff);
        List<Long> deletedIds = expired.stream().map(Order::getId).toList();
        for (Order order : expired) {
            deliveryBoyService.cleanupForDeletedOrder(order.getId());
            orderRepository.delete(order);
        }
        orderArchiveRepository.deleteByOrderCreatedAtBefore(cutoff);
        deliveryBoyService.cleanupOldNotifications(cutoff);
        if (!deletedIds.isEmpty()) {
            broadcastCleanupEvent(deletedIds);
        }
        return deletedIds.size();
    }

    private void broadcastOrderEvent(OrderDto dto, boolean newOrder) {
        Runnable sendAction = () -> {
            try {
                messagingTemplate.convertAndSend("/topic/admin/orders", dto);
                messagingTemplate.convertAndSend("/topic/orders/" + dto.orderNumber(), dto);
                if (!newOrder) {
                    messagingTemplate.convertAndSend("/topic/orders/updates", dto);
                }
            } catch (Exception ignored) {
                // Do not fail order persistence if WebSocket broker has no active subscribers
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    sendAction.run();
                }
            });
        } else {
            sendAction.run();
        }
    }

    private void broadcastCleanupEvent(List<Long> deletedIds) {
        try {
            CleanupEventDto event = new CleanupEventDto(
                    "ORDERS_EXPIRED_CLEANUP",
                    deletedIds,
                    deletedIds.size(),
                    Instant.now()
            );
            messagingTemplate.convertAndSend("/topic/admin/orders/cleanup", event);
            messagingTemplate.convertAndSend("/topic/orders/cleanup", event);
        } catch (Exception ignored) {
        }
    }

    private String trimToNull(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        return value.trim();
    }

    private String generateUniqueOrderNumber() {
        String datePart = LocalDate.now(ZoneId.of("Asia/Kolkata")).format(ORDER_DATE_FMT);
        for (int attempt = 0; attempt < 5; attempt++) {
            long seq = ORDER_SEQ.incrementAndGet() % 10000;
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 4).toUpperCase();
            String candidate = String.format("ORD-%s-%04d%s", datePart, seq, suffix);
            if (orderRepository.findByOrderNumber(candidate).isEmpty()
                    && !orderArchiveRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        return "ORD-" + datePart + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
    }
}
