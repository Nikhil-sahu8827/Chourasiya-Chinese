package com.restaurant.features.orders.dto;

import com.restaurant.features.orders.Order;
import com.restaurant.features.orders.OrderItem;
import com.restaurant.features.orders.OrderStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {}

    public record PlaceOrderItemRequest(
            @NotNull(message = "Food item ID is required.")
            Long foodItemId,

            @Min(value = 1, message = "Quantity must be at least 1.")
            int quantity
    ) {}

    public record PlaceOrderRequest(
            @NotBlank(message = "Customer name is required.")
            @Size(max = 120, message = "Customer name must not exceed 120 characters.")
            String customerName,

            @NotBlank(message = "Customer mobile number is required.")
            @Size(max = 25, message = "Mobile number must not exceed 25 characters.")
            String customerMobile,

            @NotBlank(message = "Delivery address is required.")
            @Size(max = 500, message = "Delivery address must not exceed 500 characters.")
            String deliveryAddress,

            @Size(max = 120, message = "House/Flat number must not exceed 120 characters.")
            String houseFlatNumber,

            @Size(max = 200, message = "Area/Landmark must not exceed 200 characters.")
            String areaLandmark,

            @Size(max = 100, message = "City must not exceed 100 characters.")
            String city,

            @Size(max = 20, message = "PIN code must not exceed 20 characters.")
            String pinCode,

            @Size(max = 500, message = "Delivery instructions must not exceed 500 characters.")
            String deliveryInstructions,

            Long addressId,
            Double latitude,
            Double longitude,

            @NotEmpty(message = "Order must contain at least one item.")
            @Valid
            List<PlaceOrderItemRequest> items
    ) {}

    public record UpdateOrderStatusRequest(
            @NotNull(message = "Order status is required.")
            OrderStatus status,

            @Size(max = 300, message = "Rejection reason must not exceed 300 characters.")
            String rejectionReason
    ) {}

    public record CancelOrderRequest(
            @NotBlank(message = "Please select a cancellation reason.")
            @Size(max = 300, message = "Cancellation reason must not exceed 300 characters.")
            String reason
    ) {}

    public record OrderItemDto(
            Long id,
            Long foodItemId,
            String foodName,
            BigDecimal unitPrice,
            int quantity,
            BigDecimal subtotal
    ) {
        public static OrderItemDto from(OrderItem item) {
            return new OrderItemDto(
                    item.getId(),
                    item.getFoodItemId(),
                    item.getFoodName(),
                    item.getUnitPrice(),
                    item.getQuantity(),
                    item.getSubtotal()
            );
        }
    }

    public record OrderDto(
            Long id,
            String orderNumber,
            Long userId,
            String customerName,
            String customerMobile,
            String deliveryAddress,
            String houseFlatNumber,
            String areaLandmark,
            String city,
            String pinCode,
            String deliveryInstructions,
            BigDecimal itemSubtotal,
            BigDecimal discountAmount,
            BigDecimal deliveryCharge,
            BigDecimal freeDeliveryDiscount,
            Long appliedOfferId,
            String appliedOfferTitle,
            String appliedOfferDetails,
            BigDecimal totalAmount,
            String paymentMode,
            OrderStatus orderStatus,
            String rejectionReason,
            Double latitude,
            Double longitude,
            Long assignedDeliveryBoyId,
            String assignedDeliveryBoyName,
            String assignedDeliveryBoyMobile,
            String assignedDeliveryBoyWhatsapp,
            String assignedDeliveryBoyProfileImage,
            Instant assignedAt,
            Integer estimatedDeliveryMinutes,
            String assignmentMessage,
            Boolean waitingForDeliveryPartner,
            String nextAvailableDeliveryBoyName,
            Integer nextAvailableInMinutes,
            Instant nextAvailableAt,
            List<OrderItemDto> items,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static OrderDto from(Order order) {
            return from(order, null, null, null, null, null, false, null, null, null);
        }

        public static OrderDto from(
                Order order,
                String deliveryBoyName,
                String deliveryBoyMobile,
                String deliveryBoyWhatsapp,
                String deliveryBoyProfileImage,
                String assignmentMessage
        ) {
            return from(
                    order,
                    deliveryBoyName,
                    deliveryBoyMobile,
                    deliveryBoyWhatsapp,
                    deliveryBoyProfileImage,
                    assignmentMessage,
                    false,
                    null,
                    null,
                    null
            );
        }

        public static OrderDto from(
                Order order,
                String deliveryBoyName,
                String deliveryBoyMobile,
                String deliveryBoyWhatsapp,
                String deliveryBoyProfileImage,
                String assignmentMessage,
                boolean waitingForDeliveryPartner,
                String nextAvailableDeliveryBoyName,
                Integer nextAvailableInMinutes,
                Instant nextAvailableAt
        ) {
            return new OrderDto(
                    order.getId(),
                    order.getOrderNumber(),
                    order.getUserId(),
                    order.getCustomerName(),
                    order.getCustomerMobile(),
                    order.getDeliveryAddress(),
                    order.getHouseFlatNumber(),
                    order.getAreaLandmark(),
                    order.getCity(),
                    order.getPinCode(),
                    order.getDeliveryInstructions(),
                    order.getItemSubtotal() != null ? order.getItemSubtotal() : order.getTotalAmount(),
                    order.getDiscountAmount() != null ? order.getDiscountAmount() : BigDecimal.ZERO,
                    order.getDeliveryCharge() != null ? order.getDeliveryCharge() : BigDecimal.ZERO,
                    order.getFreeDeliveryDiscount() != null ? order.getFreeDeliveryDiscount() : BigDecimal.ZERO,
                    order.getAppliedOfferId(),
                    order.getAppliedOfferTitle(),
                    order.getAppliedOfferDetails(),
                    order.getTotalAmount(),
                    order.getPaymentMode(),
                    order.getOrderStatus(),
                    order.getRejectionReason(),
                    order.getLatitude(),
                    order.getLongitude(),
                    order.getAssignedDeliveryBoyId(),
                    deliveryBoyName,
                    deliveryBoyMobile,
                    deliveryBoyWhatsapp,
                    deliveryBoyProfileImage,
                    order.getAssignedAt(),
                    order.getEstimatedDeliveryMinutes(),
                    assignmentMessage,
                    waitingForDeliveryPartner,
                    nextAvailableDeliveryBoyName,
                    nextAvailableInMinutes,
                    nextAvailableAt,
                    order.getItems().stream().map(OrderItemDto::from).toList(),
                    order.getCreatedAt(),
                    order.getUpdatedAt()
            );
        }
    }

    public record CleanupEventDto(
            String type,
            List<Long> deletedOrderIds,
            int deletedCount,
            Instant timestamp
    ) {}
}
