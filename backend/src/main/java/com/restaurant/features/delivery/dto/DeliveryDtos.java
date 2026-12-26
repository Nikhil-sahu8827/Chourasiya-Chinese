package com.restaurant.features.delivery.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class DeliveryDtos {

    private DeliveryDtos() {}

    public record CheckEligibilityRequest(
            @NotNull(message = "Latitude is required.")
            @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90.")
            @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90.")
            Double latitude,

            @NotNull(message = "Longitude is required.")
            @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180.")
            @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180.")
            Double longitude
    ) {}

    public record DeliveryEligibilityResponse(
            boolean success,
            boolean deliveryAvailable,
            double distanceKm,
            double maximumDeliveryRadiusKm,
            boolean homeDeliveryEnabled,
            String message
    ) {}

    public record AddressRequest(
            @NotBlank(message = "Address label is required.")
            @Size(max = 50, message = "Label must not exceed 50 characters.")
            String label,

            @NotBlank(message = "Delivery address is required.")
            @Size(max = 500, message = "Delivery address must not exceed 500 characters.")
            String addressLine,

            @Size(max = 200, message = "Landmark must not exceed 200 characters.")
            String landmark,

            @NotNull(message = "Latitude is required.")
            @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90.")
            @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90.")
            Double latitude,

            @NotNull(message = "Longitude is required.")
            @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180.")
            @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180.")
            Double longitude,

            boolean isDefault
    ) {}

    public record CustomerAddressDto(
            Long id,
            String label,
            String addressLine,
            String landmark,
            Double latitude,
            Double longitude,
            boolean isDefault,
            boolean deliveryAvailable,
            double distanceKm,
            double maximumDeliveryRadiusKm,
            String eligibilityMessage,
            Instant updatedAt
    ) {}
}
