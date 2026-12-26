package com.restaurant.features.delivery;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.DeliveryOutOfRangeException;
import com.restaurant.features.delivery.dto.DeliveryDtos.DeliveryEligibilityResponse;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSetting;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
public class DeliveryEligibilityService {

    private static final Logger log = LoggerFactory.getLogger(DeliveryEligibilityService.class);

    public static final String ELIGIBLE_MESSAGE = "Great! Your location is within our delivery zone.";
    public static final String HOME_DELIVERY_DISABLED_MESSAGE =
            "Home delivery is currently disabled by Chourasiya Chinese. Please try again later.";
    public static final String MISSING_COORDINATES_MESSAGE =
            "Please verify your delivery location (latitude and longitude) before placing an order.";
    public static final String INVALID_COORDINATES_MESSAGE =
            "Invalid delivery coordinates provided. Latitude must be between -90 and 90, and longitude between -180 and 180.";
    public static final String MISSING_RESTAURANT_CONFIG_MESSAGE =
            "Delivery zone cannot be verified because restaurant coordinates are not configured.";

    private final RestaurantService restaurantService;

    public DeliveryEligibilityService(RestaurantService restaurantService) {
        this.restaurantService = restaurantService;
    }

    @Transactional
    public DeliveryEligibilityResponse checkEligibility(Double customerLat, Double customerLng) {
        if (customerLat == null || customerLng == null) {
            throw new BadRequestException(MISSING_COORDINATES_MESSAGE);
        }
        if (!DeliveryDistanceCalculator.isValidCoordinate(customerLat, customerLng)) {
            throw new BadRequestException(INVALID_COORDINATES_MESSAGE);
        }

        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        return evaluateAgainstSetting(setting, customerLat, customerLng);
    }

    /**
     * Authoritative backend check called during order placement.
     * Throws BadRequestException (400) for missing/invalid coordinates or missing restaurant config.
     * Throws DeliveryOutOfRangeException (403) when home delivery is disabled or customer is outside radius.
     */
    @Transactional
    public DeliveryEligibilityResponse assertDeliveryEligible(Double customerLat, Double customerLng) {
        DeliveryEligibilityResponse result = checkEligibility(customerLat, customerLng);
        if (!result.deliveryAvailable()) {
            throw new DeliveryOutOfRangeException(result.message());
        }
        return result;
    }

    public DeliveryEligibilityResponse evaluateAgainstSetting(
            RestaurantSetting setting,
            Double customerLat,
            Double customerLng
    ) {
        if (!DeliveryDistanceCalculator.isValidCoordinate(customerLat, customerLng)) {
            throw new BadRequestException(INVALID_COORDINATES_MESSAGE);
        }
        if (setting == null
                || !DeliveryDistanceCalculator.isValidCoordinate(
                setting.getRestaurantLatitude(), setting.getRestaurantLongitude())) {
            throw new BadRequestException(MISSING_RESTAURANT_CONFIG_MESSAGE);
        }

        double maxRadiusKm = (setting.getMaxDeliveryRadiusKm() != null && setting.getMaxDeliveryRadiusKm() > 0)
                ? setting.getMaxDeliveryRadiusKm()
                : 2.5;

        double rawDistanceKm = DeliveryDistanceCalculator.calculateDistanceKm(
                setting.getRestaurantLatitude(),
                setting.getRestaurantLongitude(),
                customerLat,
                customerLng
        );
        double displayDistanceKm = DeliveryDistanceCalculator.roundForDisplay(rawDistanceKm);

        if (!setting.isHomeDeliveryEnabled()) {
            log.info(
                    "Delivery eligibility check: restaurant=({}, {}), customer=({}, {}), distanceKm={} (raw={}), maxRadiusKm={}, homeDeliveryEnabled=false, eligible=false",
                    setting.getRestaurantLatitude(),
                    setting.getRestaurantLongitude(),
                    customerLat,
                    customerLng,
                    displayDistanceKm,
                    rawDistanceKm,
                    maxRadiusKm
            );
            return new DeliveryEligibilityResponse(
                    true,
                    false,
                    displayDistanceKm,
                    maxRadiusKm,
                    false,
                    HOME_DELIVERY_DISABLED_MESSAGE
            );
        }

        // Compare using unrounded decimal distance before rounding for display
        boolean eligible = DeliveryDistanceCalculator.isWithinRadius(rawDistanceKm, maxRadiusKm);
        log.info(
                "Delivery eligibility check: restaurant=({}, {}), customer=({}, {}), distanceKm={} (raw={}), maxRadiusKm={}, homeDeliveryEnabled=true, eligible={}",
                setting.getRestaurantLatitude(),
                setting.getRestaurantLongitude(),
                customerLat,
                customerLng,
                displayDistanceKm,
                rawDistanceKm,
                maxRadiusKm,
                eligible
        );
        String message = eligible
                ? ELIGIBLE_MESSAGE
                : formatOutOfRangeMessage(maxRadiusKm);

        return new DeliveryEligibilityResponse(
                true,
                eligible,
                displayDistanceKm,
                maxRadiusKm,
                true,
                message
        );
    }

    public static String formatOutOfRangeMessage(double maxRadiusKm) {
        String radiusLabel = BigDecimal.valueOf(maxRadiusKm).stripTrailingZeros().toPlainString();
        return "Sorry! Your location is outside our delivery zone. We currently deliver only within "
                + radiusLabel + " KM of Chourasiya Chinese.";
    }
}
