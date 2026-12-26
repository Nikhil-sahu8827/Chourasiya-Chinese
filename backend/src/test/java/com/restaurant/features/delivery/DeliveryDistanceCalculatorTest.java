package com.restaurant.features.delivery;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.DeliveryOutOfRangeException;
import com.restaurant.features.delivery.dto.DeliveryDtos.DeliveryEligibilityResponse;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSetting;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DeliveryDistanceCalculatorTest {

    private static final double BASE_LAT = 22.7196;
    private static final double BASE_LNG = 75.8577;
    private static final double MAX_RADIUS_KM = 2.5;

    private RestaurantService restaurantService;
    private DeliveryEligibilityService eligibilityService;
    private RestaurantSetting setting;

    @BeforeEach
    void setUp() {
        restaurantService = mock(RestaurantService.class);
        eligibilityService = new DeliveryEligibilityService(restaurantService);
        setting = new RestaurantSetting();
        setting.setRestaurantLatitude(BASE_LAT);
        setting.setRestaurantLongitude(BASE_LNG);
        setting.setMaxDeliveryRadiusKm(MAX_RADIUS_KM);
        setting.setHomeDeliveryEnabled(true);
        when(restaurantService.getOrCreateSetting()).thenReturn(setting);
    }

    /**
     * Moves due north from BASE_LAT by the exact arc distance on a sphere of radius 6371.0 km.
     */
    private double latAtNorthDistanceKm(double targetKm) {
        double deltaDegrees = Math.toDegrees(targetKm / DeliveryDistanceCalculator.EARTH_RADIUS_KM);
        return BASE_LAT + deltaDegrees;
    }

    @ParameterizedTest(name = "distance={0} KM => eligible={1}")
    @CsvSource({
            "0.5,  true",
            "1.0,  true",
            "2.0,  true",
            "2.49, true",
            "2.50, true",
            "2.51, false",
            "3.0,  false",
            "5.0,  false"
    })
    void testRequiredDistanceScenarios(double targetDistanceKm, boolean expectedEligible) {
        double customerLat = latAtNorthDistanceKm(targetDistanceKm);
        DeliveryEligibilityResponse response = eligibilityService.checkEligibility(customerLat, BASE_LNG);

        assertTrue(response.success());
        assertEquals(expectedEligible, response.deliveryAvailable());
        assertEquals(2.5, response.maximumDeliveryRadiusKm());
        assertEquals(targetDistanceKm, response.distanceKm(), 0.01);

        if (expectedEligible) {
            assertEquals("Great! Your location is within our delivery zone.", response.message());
            assertDoesNotThrow(() -> eligibilityService.assertDeliveryEligible(customerLat, BASE_LNG));
        } else {
            assertEquals(
                    "Sorry! Your location is outside our delivery zone. We currently deliver only within 2.5 KM of Chourasiya Chinese.",
                    response.message()
            );
            assertThrows(
                    DeliveryOutOfRangeException.class,
                    () -> eligibilityService.assertDeliveryEligible(customerLat, BASE_LNG)
            );
        }
    }

    @Test
    void doesNotRoundBeforeCheckingEligibility() {
        // 2.504 KM would round to 2.50 KM for display, but MUST be rejected because raw > 2.5
        double customerLat = latAtNorthDistanceKm(2.504);
        double raw = DeliveryDistanceCalculator.calculateDistanceKm(BASE_LAT, BASE_LNG, customerLat, BASE_LNG);
        assertTrue(raw > 2.5 && raw < 2.505);

        DeliveryEligibilityResponse response = eligibilityService.checkEligibility(customerLat, BASE_LNG);
        assertFalse(response.deliveryAvailable());
        assertThrows(
                DeliveryOutOfRangeException.class,
                () -> eligibilityService.assertDeliveryEligible(customerLat, BASE_LNG)
        );
    }

    @Test
    void rejectsMissingOrInvalidCoordinates() {
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(null, BASE_LNG));
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(BASE_LAT, null));
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(95.0, BASE_LNG));
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(BASE_LAT, 185.0));
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(Double.NaN, BASE_LNG));
    }

    @Test
    void rejectsWhenRestaurantCoordinatesMissing() {
        setting.setRestaurantLatitude(null);
        setting.setRestaurantLongitude(null);
        assertThrows(BadRequestException.class, () -> eligibilityService.checkEligibility(BASE_LAT, BASE_LNG));
    }

    @Test
    void rejectsWhenHomeDeliveryDisabled() {
        setting.setHomeDeliveryEnabled(false);
        double customerLat = latAtNorthDistanceKm(0.5);
        DeliveryEligibilityResponse response = eligibilityService.checkEligibility(customerLat, BASE_LNG);
        assertFalse(response.deliveryAvailable());
        assertFalse(response.homeDeliveryEnabled());
        assertThrows(
                DeliveryOutOfRangeException.class,
                () -> eligibilityService.assertDeliveryEligible(customerLat, BASE_LNG)
        );
    }
}
