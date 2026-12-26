package com.restaurant.features.orders;

import com.restaurant.features.auth.User;
import com.restaurant.features.orders.dto.OrderDtos.CancelOrderRequest;
import com.restaurant.features.orders.dto.OrderDtos.OrderDto;
import com.restaurant.features.orders.dto.OrderDtos.PlaceOrderRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<OrderDto> placeOrder(
            @Valid @RequestBody PlaceOrderRequest req,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.placeOrder(req, user));
    }

    @GetMapping("/my-orders")
    public ResponseEntity<List<OrderDto>> getMyOrders(
            @AuthenticationPrincipal User user,
            @RequestParam(required = false) String orderNumbers
    ) {
        return ResponseEntity.ok(orderService.getMyOrders(user, orderNumbers));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderDto> getOrderById(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<OrderDto> cancelMyOrder(
            @PathVariable Long id,
            @Valid @RequestBody CancelOrderRequest req,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(orderService.cancelOrderByCustomer(id, req.reason(), user));
    }
}
