package com.restaurant.features.deliveryboy.dto;

import com.restaurant.features.delivery.DeliveryDistanceCalculator;
import com.restaurant.features.deliveryboy.AssignmentStatus;
import com.restaurant.features.deliveryboy.AvailabilityStatus;
import com.restaurant.features.deliveryboy.DeliveryAssignment;
import com.restaurant.features.deliveryboy.DeliveryBoy;
import com.restaurant.features.deliveryboy.DeliveryStatusHistory;
import com.restaurant.features.deliveryboy.OrderNotification;
import com.restaurant.features.deliveryboy.WhatsAppUrlHelper;
import com.restaurant.features.orders.Order;
import com.restaurant.features.orders.OrderStatus;
import com.restaurant.features.orders.dto.OrderDtos.OrderItemDto;
import com.restaurant.features.restaurant.RestaurantSetting;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class DeliveryBoyDtos {

    private DeliveryBoyDtos() {}

    public record CreateDeliveryBoyRequest(
            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
            String name,

            @NotBlank(message = "Mobile number is required.")
            @Size(max = 20, message = "Mobile number must not exceed 20 characters.")
            String mobileNumber,

            @Size(max = 20, message = "WhatsApp number must not exceed 20 characters.")
            String whatsappNumber,

            @Email(message = "Please enter a valid email address.")
            @Size(max = 160)
            String email,

            @NotBlank(message = "Password is required.")
            @Size(min = 6, max = 100, message = "Password must be at least 6 characters long.")
            String password,

            @Size(max = 500)
            String address,

            @Size(max = 500)
            String profileImageUrl,

            Boolean active,

            AvailabilityStatus availabilityStatus
    ) {}

    public record UpdateDeliveryBoyRequest(
            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
            String name,

            @NotBlank(message = "Mobile number is required.")
            @Size(max = 20, message = "Mobile number must not exceed 20 characters.")
            String mobileNumber,

            @Size(max = 20, message = "WhatsApp number must not exceed 20 characters.")
            String whatsappNumber,

            @Email(message = "Please enter a valid email address.")
            @Size(max = 160)
            String email,

            @Size(min = 6, max = 100, message = "Password must be at least 6 characters long.")
            String password,

            @Size(max = 500)
            String address,

            @Size(max = 500)
            String profileImageUrl,

            Boolean active,

            AvailabilityStatus availabilityStatus
    ) {}

    public record UpdateDeliveryBoyStatusRequest(
            Boolean active,
            AvailabilityStatus availabilityStatus
    ) {}

    public record AssignDeliveryBoyRequest(
            Long deliveryBoyId,
            @Size(max = 300)
            String notes
    ) {}

    public record ReassignDeliveryBoyRequest(
            @NotNull(message = "New delivery boy ID is required.")
            Long deliveryBoyId,
            @Size(max = 300)
            String notes
    ) {}

    public record UpdateDeliveryOrderStatusRequest(
            @NotNull(message = "Order status is required.")
            OrderStatus status,
            @Size(max = 300)
            String note
    ) {}

    public record RejectAssignmentRequest(
            @Size(max = 300)
            String reason
    ) {}

    public record NextAvailableRiderEta(
            Long deliveryBoyId,
            String deliveryBoyName,
            int estimatedMinutes,
            Instant estimatedAvailableAt
    ) {}

    public record DeliveryBoySummaryDto(
            Long id,
            String name,
            String mobileNumber,
            String whatsappNumber,
            String formattedWhatsappNumber,
            String profileImageUrl,
            AvailabilityStatus availabilityStatus,
            boolean active
    ) {
        public static DeliveryBoySummaryDto from(DeliveryBoy boy) {
            if (boy == null) {
                return null;
            }
            return new DeliveryBoySummaryDto(
                    boy.getId(),
                    boy.getName(),
                    boy.getMobileNumber(),
                    boy.getWhatsappNumber(),
                    WhatsAppUrlHelper.normalizeForWhatsApp(boy.getWhatsappNumber()),
                    boy.getProfileImageUrl(),
                    boy.getAvailabilityStatus(),
                    boy.isActive()
            );
        }
    }

    public record DeliveryBoyDto(
            Long id,
            Long userId,
            String name,
            String mobileNumber,
            String whatsappNumber,
            String formattedWhatsappNumber,
            String email,
            String address,
            String profileImageUrl,
            boolean active,
            AvailabilityStatus availabilityStatus,
            int activeDeliveryCount,
            int completedDeliveriesCount,
            Instant lastAssignedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static DeliveryBoyDto from(DeliveryBoy boy) {
            return new DeliveryBoyDto(
                    boy.getId(),
                    boy.getUserId(),
                    boy.getName(),
                    boy.getMobileNumber(),
                    boy.getWhatsappNumber(),
                    WhatsAppUrlHelper.normalizeForWhatsApp(boy.getWhatsappNumber()),
                    boy.getEmail(),
                    boy.getAddress(),
                    boy.getProfileImageUrl(),
                    boy.isActive(),
                    boy.getAvailabilityStatus(),
                    boy.getActiveDeliveryCount(),
                    boy.getCompletedDeliveriesCount(),
                    boy.getLastAssignedAt(),
                    boy.getCreatedAt(),
                    boy.getUpdatedAt()
            );
        }
    }

    public record DeliveryBoyDetailDto(
            DeliveryBoyDto profile,
            List<DeliveryOrderDto> assignedOrders,
            List<DeliveryOrderDto> completedOrders
    ) {}

    public record DeliveryAssignmentDto(
            Long id,
            Long orderId,
            String orderNumber,
            Long deliveryBoyId,
            String deliveryBoyName,
            String deliveryBoyMobile,
            String deliveryBoyWhatsapp,
            String deliveryBoyProfileImage,
            Instant assignedAt,
            AssignmentStatus assignmentStatus,
            Instant completedAt,
            Instant releasedAt,
            String notes
    ) {
        public static DeliveryAssignmentDto from(DeliveryAssignment a) {
            return new DeliveryAssignmentDto(
                    a.getId(),
                    a.getOrder().getId(),
                    a.getOrder().getOrderNumber(),
                    a.getDeliveryBoy().getId(),
                    a.getDeliveryBoy().getName(),
                    a.getDeliveryBoy().getMobileNumber(),
                    a.getDeliveryBoy().getWhatsappNumber(),
                    a.getDeliveryBoy().getProfileImageUrl(),
                    a.getAssignedAt(),
                    a.getAssignmentStatus(),
                    a.getCompletedAt(),
                    a.getReleasedAt(),
                    a.getNotes()
            );
        }
    }

    public record StatusHistoryDto(
            Long id,
            String previousStatus,
            String newStatus,
            String changedByRole,
            String changedByName,
            String note,
            Instant createdAt
    ) {
        public static StatusHistoryDto from(DeliveryStatusHistory h) {
            return new StatusHistoryDto(
                    h.getId(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getChangedByRole(),
                    h.getChangedByName(),
                    h.getNote(),
                    h.getCreatedAt()
            );
        }
    }

    public record OrderDeliveryDetailsDto(
            Long orderId,
            String orderNumber,
            OrderStatus orderStatus,
            String customerName,
            String customerMobile,
            String deliveryAddress,
            String houseFlatNumber,
            String areaLandmark,
            String city,
            String pinCode,
            String deliveryInstructions,
            BigDecimal totalAmount,
            Integer estimatedDeliveryMinutes,
            boolean assigned,
            DeliveryBoySummaryDto deliveryBoy,
            Instant assignedAt,
            AssignmentStatus assignmentStatus,
            Double latitude,
            Double longitude,
            List<StatusHistoryDto> statusHistory,
            List<DeliveryAssignmentDto> assignmentHistory
    ) {}

    public record DeliveryOrderDto(
            Long orderId,
            String orderNumber,
            String customerName,
            String customerMobile,
            String deliveryAddress,
            String houseFlatNumber,
            String areaLandmark,
            String city,
            String pinCode,
            String deliveryInstructions,
            BigDecimal totalAmount,
            String paymentMode,
            OrderStatus orderStatus,
            AssignmentStatus assignmentStatus,
            Instant assignedAt,
            Instant completedAt,
            Instant responseDeadlineAt,
            Double latitude,
            Double longitude,
            Double restaurantLatitude,
            Double restaurantLongitude,
            String restaurantAddress,
            Double distanceKm,
            String googleMapsUrl,
            List<OrderItemDto> items,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static DeliveryOrderDto from(DeliveryAssignment a) {
            return from(a, null);
        }

        public static DeliveryOrderDto from(DeliveryAssignment a, RestaurantSetting setting) {
            Order o = a.getOrder();
            Double restLat = setting != null ? setting.getRestaurantLatitude() : null;
            Double restLng = setting != null ? setting.getRestaurantLongitude() : null;
            String restAddr = setting != null ? setting.getRestaurantAddress() : null;

            Double distanceKm = null;
            if (restLat != null && restLng != null && o.getLatitude() != null && o.getLongitude() != null) {
                double raw = DeliveryDistanceCalculator.calculateDistanceKm(
                        restLat, restLng, o.getLatitude(), o.getLongitude());
                distanceKm = Math.round(raw * 100.0) / 100.0;
            }

            String mapsUrl = null;
            if (o.getLatitude() != null && o.getLongitude() != null) {
                mapsUrl = "https://www.google.com/maps/dir/?api=1&destination="
                        + o.getLatitude() + "," + o.getLongitude();
            }

            return new DeliveryOrderDto(
                    o.getId(),
                    o.getOrderNumber(),
                    o.getCustomerName(),
                    o.getCustomerMobile(),
                    o.getDeliveryAddress(),
                    o.getHouseFlatNumber(),
                    o.getAreaLandmark(),
                    o.getCity(),
                    o.getPinCode(),
                    o.getDeliveryInstructions(),
                    o.getTotalAmount(),
                    o.getPaymentMode(),
                    o.getOrderStatus(),
                    a.getAssignmentStatus(),
                    a.getAssignedAt(),
                    a.getCompletedAt(),
                    a.getResponseDeadlineAt(),
                    o.getLatitude(),
                    o.getLongitude(),
                    restLat,
                    restLng,
                    restAddr,
                    distanceKm,
                    mapsUrl,
                    o.getItems().stream().map(OrderItemDto::from).toList(),
                    o.getCreatedAt(),
                    o.getUpdatedAt()
            );
        }
    }

    public record NotificationDto(
            Long id,
            String recipientRole,
            Long orderId,
            String orderNumber,
            String title,
            String message,
            String type,
            boolean read,
            Instant createdAt
    ) {
        public static NotificationDto from(OrderNotification n) {
            return new NotificationDto(
                    n.getId(),
                    n.getRecipientRole(),
                    n.getOrderId(),
                    n.getOrderNumber(),
                    n.getTitle(),
                    n.getMessage(),
                    n.getType(),
                    n.isReadFlag(),
                    n.getCreatedAt()
            );
        }
    }

    public record DeliveryBoyPerformanceRowDto(
            Long deliveryBoyId,
            String name,
            String mobileNumber,
            boolean active,
            AvailabilityStatus availabilityStatus,
            long totalAssignedOrders,
            long deliveredOrders,
            long pendingOrders,
            BigDecimal totalDeliveredAmount
    ) {}

    public record DeliveryBoyPerformanceSummaryDto(
            String range,
            String startDate,
            String endDate,
            long overallAssignedOrders,
            long overallDeliveredOrders,
            long overallPendingOrders,
            BigDecimal overallDeliveredAmount,
            List<DeliveryBoyPerformanceRowDto> deliveryBoys
    ) {}

    public record DeliveryRecordItemDto(
            Long orderId,
            String orderNumber,
            String customerName,
            String customerMobile,
            Instant deliveryDateTime,
            Instant assignedAt,
            Instant completedAt,
            BigDecimal orderAmount,
            OrderStatus orderStatus,
            AssignmentStatus assignmentStatus,
            String deliveryStatusLabel
    ) {}

    public record DeliveryBoyRecordsResponseDto(
            DeliveryBoyPerformanceRowDto summary,
            String range,
            String startDate,
            String endDate,
            List<DeliveryRecordItemDto> records
    ) {}
}
