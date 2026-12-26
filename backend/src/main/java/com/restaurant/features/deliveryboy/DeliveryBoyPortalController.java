package com.restaurant.features.deliveryboy;

import com.restaurant.features.auth.User;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.DeliveryBoyDto;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.DeliveryOrderDto;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.RejectAssignmentRequest;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.UpdateDeliveryBoyStatusRequest;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.UpdateDeliveryOrderStatusRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/delivery-boy")
public class DeliveryBoyPortalController {

    private final DeliveryBoyService deliveryBoyService;

    public DeliveryBoyPortalController(DeliveryBoyService deliveryBoyService) {
        this.deliveryBoyService = deliveryBoyService;
    }

    @GetMapping("/profile")
    public ResponseEntity<DeliveryBoyDto> getProfile(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(deliveryBoyService.getCurrentDeliveryBoyProfile(user));
    }

    @PatchMapping("/availability")
    public ResponseEntity<DeliveryBoyDto> updateAvailability(
            @AuthenticationPrincipal User user,
            @RequestBody UpdateDeliveryBoyStatusRequest req
    ) {
        return ResponseEntity.ok(deliveryBoyService.updateOwnAvailability(user, req.availabilityStatus()));
    }

    @GetMapping("/orders")
    public ResponseEntity<List<DeliveryOrderDto>> getAssignedOrders(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "true") boolean includeCompleted
    ) {
        return ResponseEntity.ok(deliveryBoyService.getDeliveryBoyOrders(user, includeCompleted));
    }

    @GetMapping("/orders/{orderId}")
    public ResponseEntity<DeliveryOrderDto> getOrderById(
            @AuthenticationPrincipal User user,
            @PathVariable Long orderId
    ) {
        return ResponseEntity.ok(deliveryBoyService.getDeliveryBoyOrderById(user, orderId));
    }

    @PatchMapping("/orders/{orderId}/status")
    public ResponseEntity<DeliveryOrderDto> updateOrderStatus(
            @AuthenticationPrincipal User user,
            @PathVariable Long orderId,
            @Valid @RequestBody UpdateDeliveryOrderStatusRequest req
    ) {
        return ResponseEntity.ok(deliveryBoyService.updateDeliveryBoyOrderStatus(user, orderId, req));
    }

    @PostMapping("/orders/{orderId}/accept")
    public ResponseEntity<DeliveryOrderDto> acceptOrder(
            @AuthenticationPrincipal User user,
            @PathVariable Long orderId
    ) {
        return ResponseEntity.ok(deliveryBoyService.acceptAssignedOrder(user, orderId));
    }

    @PostMapping("/orders/{orderId}/reject")
    public ResponseEntity<java.util.Map<String, String>> rejectOrder(
            @AuthenticationPrincipal User user,
            @PathVariable Long orderId,
            @RequestBody(required = false) RejectAssignmentRequest req
    ) {
        deliveryBoyService.rejectAssignedOrder(user, orderId, req != null ? req.reason() : null);
        return ResponseEntity.ok(java.util.Map.of("message", "Order assignment rejected and queued for reassignment."));
    }
}
