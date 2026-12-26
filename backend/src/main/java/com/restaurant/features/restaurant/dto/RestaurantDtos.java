package com.restaurant.features.restaurant.dto;

import com.restaurant.features.restaurant.ManualOverride;
import com.restaurant.features.restaurant.RestaurantHoliday;
import com.restaurant.features.restaurant.RestaurantSchedule;
import com.restaurant.features.restaurant.RestaurantSetting;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public final class RestaurantDtos {

    private RestaurantDtos() {}

    public record RestaurantStatusDto(
            boolean open,
            String message,
            String openingTime,
            String closingTime,
            String nextOpeningTime,
            BigDecimal minimumOrderAmount,
            String whatsappNumber,
            String restaurantName,
            String restaurantAddress,
            Double restaurantLatitude,
            Double restaurantLongitude,
            Double maxDeliveryRadiusKm,
            boolean homeDeliveryEnabled,
            String timezone,
            ManualOverride manualOverride,
            Instant overrideExpiresAt
    ) {}

    public record RestaurantSettingDto(
            Long id,
            String restaurantName,
            String restaurantAddress,
            String whatsappNumber,
            String timezone,
            BigDecimal minimumOrderAmount,
            Double restaurantLatitude,
            Double restaurantLongitude,
            Double maxDeliveryRadiusKm,
            boolean homeDeliveryEnabled,
            ManualOverride manualOverride,
            Instant overrideExpiresAt
    ) {
        public static RestaurantSettingDto from(RestaurantSetting setting) {
            return new RestaurantSettingDto(
                    setting.getId(),
                    setting.getRestaurantName(),
                    setting.getRestaurantAddress(),
                    setting.getWhatsappNumber(),
                    setting.getTimezone(),
                    setting.getMinimumOrderAmount(),
                    setting.getRestaurantLatitude(),
                    setting.getRestaurantLongitude(),
                    setting.getMaxDeliveryRadiusKm(),
                    setting.isHomeDeliveryEnabled(),
                    setting.getManualOverride(),
                    setting.getOverrideExpiresAt()
            );
        }
    }

    public record UpdateRestaurantSettingRequest(
            @NotBlank(message = "Restaurant name is required.")
            @Size(max = 150, message = "Restaurant name must not exceed 150 characters.")
            String restaurantName,

            @NotBlank(message = "Restaurant address is required.")
            @Size(max = 400, message = "Restaurant address must not exceed 400 characters.")
            String restaurantAddress,

            @NotBlank(message = "WhatsApp number is required.")
            @Size(max = 25, message = "WhatsApp number must not exceed 25 characters.")
            String whatsappNumber,

            @Size(max = 60, message = "Timezone must not exceed 60 characters.")
            String timezone,

            @NotNull(message = "Minimum order amount is required.")
            @DecimalMin(value = "0.0", inclusive = true, message = "Minimum order amount cannot be negative.")
            BigDecimal minimumOrderAmount,

            @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90.")
            @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90.")
            Double restaurantLatitude,

            @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180.")
            @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180.")
            Double restaurantLongitude,

            @DecimalMin(value = "0.1", message = "Delivery radius must be at least 0.1 KM.")
            @DecimalMax(value = "100.0", message = "Delivery radius cannot exceed 100 KM.")
            Double maxDeliveryRadiusKm,

            Boolean homeDeliveryEnabled,
            ManualOverride manualOverride,
            Integer overrideExpiryMinutes
    ) {}

    public record RestaurantScheduleDto(
            Long id,
            @NotNull(message = "Day of week is required.")
            DayOfWeek dayOfWeek,
            @NotNull(message = "Opening time is required.")
            LocalTime openingTime,
            @NotNull(message = "Closing time is required.")
            LocalTime closingTime,
            boolean closed
    ) {
        public static RestaurantScheduleDto from(RestaurantSchedule schedule) {
            return new RestaurantScheduleDto(
                    schedule.getId(),
                    schedule.getDayOfWeek(),
                    schedule.getOpeningTime(),
                    schedule.getClosingTime(),
                    schedule.isClosed()
            );
        }
    }

    public record RestaurantHolidayDto(
            Long id,
            LocalDate holidayDate,
            String description
    ) {
        public static RestaurantHolidayDto from(RestaurantHoliday holiday) {
            return new RestaurantHolidayDto(
                    holiday.getId(),
                    holiday.getHolidayDate(),
                    holiday.getDescription()
            );
        }
    }

    public record CreateHolidayRequest(
            @NotNull(message = "Holiday date is required.")
            LocalDate holidayDate,

            @NotBlank(message = "Holiday description is required.")
            @Size(max = 200, message = "Holiday description must not exceed 200 characters.")
            String description
    ) {}
}
