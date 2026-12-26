package com.restaurant.features.deliveryboy;

import com.restaurant.features.auth.User;
import com.restaurant.features.deliveryboy.dto.DeliveryBoyDtos.OrderDeliveryDetailsDto;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customer/orders")
public class CustomerDeliveryController {

    private final DeliveryBoyService deliveryBoyService;

    public CustomerDeliveryController(DeliveryBoyService deliveryBoyService) {
        this.deliveryBoyService = deliveryBoyService;
    }

    @GetMapping("/{orderId}/delivery-details")
    public ResponseEntity<OrderDeliveryDetailsDto> getDeliveryDetails(
            @PathVariable Long orderId,
            @AuthenticationPrincipal User customer
    ) {
        return ResponseEntity.ok(deliveryBoyService.getCustomerOrderDeliveryDetails(orderId, customer));
    }
}
