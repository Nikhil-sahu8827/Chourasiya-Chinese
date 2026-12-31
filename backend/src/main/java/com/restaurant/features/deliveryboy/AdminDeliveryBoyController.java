package com.restaurant.features.deliveryboy;

import com.restaurant.features.auth.User;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.*;
import com.restaurant.features.orders.Order;
import com.restaurant.features.orders.OrderRepository;
import com.restaurant.features.orders.OrderService;
import com.restaurant.features.orders.dto.OrderDtos.OrderDto;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminDeliveryBoyController {

    private final DeliveryBoyService deliveryBoyService;
    private final OrderService orderService;
    private final OrderRepository orderRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public AdminDeliveryBoyController(
            DeliveryBoyService deliveryBoyService,
            OrderService orderService,
            OrderRepository orderRepository,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.deliveryBoyService = deliveryBoyService;
        this.orderService = orderService;
        this.orderRepository = orderRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @PostMapping("/delivery-boys")
    public ResponseEntity<DeliveryBoyDto> createDeliveryBoy(@Valid @RequestBody CreateDeliveryBoyRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(deliveryBoyService.createDeliveryBoy(req));
    }

    @GetMapping("/delivery-boys")
    public ResponseEntity<List<DeliveryBoyDto>> getAllDeliveryBoys(
            @RequestParam(required = false, defaultValue = "false") Boolean availableOnly
    ) {
        return ResponseEntity.ok(deliveryBoyService.getAllDeliveryBoys(availableOnly));
    }

    @GetMapping("/delivery-boys/performance")
    public ResponseEntity<DeliveryBoyPerformanceSummaryDto> getDeliveryBoyPerformance(
            @RequestParam(required = false, defaultValue = "TODAY") String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        return ResponseEntity.ok(deliveryBoyService.getDeliveryBoyPerformanceSummary(range, startDate, endDate));
    }

    @GetMapping("/delivery-boys/{id}/delivery-records")
    public ResponseEntity<DeliveryBoyRecordsResponseDto> getDeliveryBoyRecords(
            @PathVariable Long id,
            @RequestParam(required = false, defaultValue = "TODAY") String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        return ResponseEntity.ok(deliveryBoyService.getDeliveryBoyRecords(id, range, startDate, endDate));
    }

    @GetMapping("/delivery-boys/{id}")
    public ResponseEntity<DeliveryBoyDetailDto> getDeliveryBoyById(@PathVariable Long id) {
        return ResponseEntity.ok(deliveryBoyService.getDeliveryBoyDetail(id));
    }

    @PutMapping("/delivery-boys/{id}")
    public ResponseEntity<DeliveryBoyDto> updateDeliveryBoy(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDeliveryBoyRequest req
    ) {
        return ResponseEntity.ok(deliveryBoyService.updateDeliveryBoy(id, req));
    }

    @PatchMapping("/delivery-boys/{id}/status")
    public ResponseEntity<DeliveryBoyDto> updateDeliveryBoyStatus(
            @PathVariable Long id,
            @RequestBody UpdateDeliveryBoyStatusRequest req
    ) {
        return ResponseEntity.ok(deliveryBoyService.updateDeliveryBoyStatus(id, req));
    }

    @DeleteMapping("/delivery-boys/{id}")
    public ResponseEntity<Map<String, String>> deleteDeliveryBoy(@PathVariable Long id) {
        deliveryBoyService.deleteDeliveryBoy(id);
        return ResponseEntity.ok(Map.of("message", "Delivery boy account deleted successfully."));
    }

    @PostMapping("/orders/{orderId}/assign-delivery-boy")
    public ResponseEntity<OrderDeliveryDetailsDto> assignDeliveryBoy(
            @PathVariable Long orderId,
            @RequestBody(required = false) AssignDeliveryBoyRequest req,
            @AuthenticationPrincipal User adminUser
    ) {
        OrderDeliveryDetailsDto details = deliveryBoyService.manuallyAssignDeliveryBoy(orderId, req, adminUser);
        broadcastOrderUpdate(orderId, details.deliveryBoy() != null ? details.deliveryBoy().name() : null);
        return ResponseEntity.ok(details);
    }

    @PostMapping("/orders/{orderId}/reassign-delivery-boy")
    public ResponseEntity<OrderDeliveryDetailsDto> reassignDeliveryBoy(
            @PathVariable Long orderId,
            @Valid @RequestBody ReassignDeliveryBoyRequest req,
            @AuthenticationPrincipal User adminUser
    ) {
        OrderDeliveryDetailsDto details = deliveryBoyService.reassignDeliveryBoy(orderId, req, adminUser);
        broadcastOrderUpdate(orderId, details.deliveryBoy() != null ? details.deliveryBoy().name() : null);
        return ResponseEntity.ok(details);
    }

    @GetMapping("/orders/{orderId}/delivery-details")
    public ResponseEntity<OrderDeliveryDetailsDto> getOrderDeliveryDetails(@PathVariable Long orderId) {
        return ResponseEntity.ok(deliveryBoyService.getAdminOrderDeliveryDetails(orderId));
    }

    private void broadcastOrderUpdate(Long orderId, String riderName) {
        try {
            Order order = orderRepository.findById(orderId).orElse(null);
            if (order != null) {
                OrderDto dto = orderService.toEnrichedOrderDto(
                        order,
                        riderName != null ? "Delivery boy assigned: " + riderName : null
                );
                messagingTemplate.convertAndSend("/topic/admin/orders", dto);
                if (order.getOrderStatus() != com.restaurant.features.orders.OrderStatus.PENDING) {
                    messagingTemplate.convertAndSend("/topic/orders/" + dto.orderNumber(), dto);
                    messagingTemplate.convertAndSend("/topic/orders/updates", dto);
                }
            }
        } catch (Exception ignored) {
        }
    }
}
