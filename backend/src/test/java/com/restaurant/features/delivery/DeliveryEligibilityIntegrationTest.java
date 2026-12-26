package com.restaurant.features.delivery;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.restaurant.features.menu.FoodItem;
import com.restaurant.features.menu.FoodItemRepository;
import com.restaurant.features.restaurant.ManualOverride;
import com.restaurant.features.restaurant.RestaurantSetting;
import com.restaurant.features.restaurant.RestaurantSettingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:deliverytestdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.h2.console.enabled=false"
})
class DeliveryEligibilityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private RestaurantSettingRepository settingRepository;

    @Autowired
    private FoodItemRepository foodItemRepository;

    private double restaurantLat;
    private double restaurantLng;
    private Long validFoodItemId;

    @BeforeEach
    void setup() {
        RestaurantSetting setting = settingRepository.findFirstByOrderByIdAsc().orElseThrow();
        setting.setRestaurantLatitude(22.7196);
        setting.setRestaurantLongitude(75.8577);
        setting.setMaxDeliveryRadiusKm(2.5);
        setting.setHomeDeliveryEnabled(true);
        setting.setManualOverride(ManualOverride.FORCE_OPEN);
        settingRepository.save(setting);

        restaurantLat = setting.getRestaurantLatitude();
        restaurantLng = setting.getRestaurantLongitude();

        FoodItem item = foodItemRepository.findAll().stream()
                .filter(f -> f.getPrice() != null && f.getPrice().doubleValue() >= 100.0)
                .findFirst()
                .orElseThrow();
        validFoodItemId = item.getId();
    }

    private double latAtNorthKm(double km) {
        return restaurantLat + Math.toDegrees(km / DeliveryDistanceCalculator.EARTH_RADIUS_KM);
    }

    @Test
    void checkEligibilityReturnsAvailableInsideZone() throws Exception {
        Map<String, Object> body = Map.of(
                "latitude", latAtNorthKm(1.45),
                "longitude", restaurantLng
        );

        mockMvc.perform(post("/api/delivery/check-eligibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.deliveryAvailable").value(true))
                .andExpect(jsonPath("$.maximumDeliveryRadiusKm").value(2.5));
    }

    @Test
    void checkEligibilityReturnsUnavailableOutsideZone() throws Exception {
        Map<String, Object> body = Map.of(
                "latitude", latAtNorthKm(3.2),
                "longitude", restaurantLng
        );

        mockMvc.perform(post("/api/delivery/check-eligibility")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.deliveryAvailable").value(false))
                .andExpect(jsonPath("$.maximumDeliveryRadiusKm").value(2.5))
                .andExpect(jsonPath("$.message").value(
                        "Sorry! Your location is outside our delivery zone. We currently deliver only within 2.5 KM of Chourasiya Chinese."
                ));
    }

    @Test
    void directOrderApiOutsideRadiusReturns403Forbidden() throws Exception {
        Map<String, Object> orderRequest = Map.of(
                "customerName", "Bypass Tester",
                "customerMobile", "9876543210",
                "deliveryAddress", "Far Away Street",
                "latitude", latAtNorthKm(3.0),
                "longitude", restaurantLng,
                "items", List.of(Map.of("foodItemId", validFoodItemId, "quantity", 2))
        );

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(
                        "Sorry! Your location is outside our delivery zone. We currently deliver only within 2.5 KM of Chourasiya Chinese."
                ));
    }

    @Test
    void directOrderApiWithoutCoordinatesReturns400BadRequest() throws Exception {
        Map<String, Object> orderRequest = Map.of(
                "customerName", "No Coords Tester",
                "customerMobile", "9876543210",
                "deliveryAddress", "Unknown Street",
                "items", List.of(Map.of("foodItemId", validFoodItemId, "quantity", 2))
        );

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void directOrderApiInsideRadiusSucceeds() throws Exception {
        Map<String, Object> orderRequest = Map.of(
                "customerName", "Valid Customer",
                "customerMobile", "9876543210",
                "deliveryAddress", "Near Restaurant Road",
                "latitude", latAtNorthKm(1.0),
                "longitude", restaurantLng,
                "items", List.of(Map.of("foodItemId", validFoodItemId, "quantity", 2))
        );

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.orderNumber").exists());
    }

    @Test
    void updatingRestaurantSettingsRequiresAdminRole() throws Exception {
        Map<String, Object> settingsPayload = Map.of(
                "restaurantName", "Chourasiya Chinese",
                "restaurantAddress", "Main Road",
                "whatsappNumber", "919876543210",
                "minimumOrderAmount", 150,
                "maxDeliveryRadiusKm", 50.0
        );

        mockMvc.perform(put("/api/admin/restaurant/settings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settingsPayload)))
                .andExpect(status().isForbidden());
    }
}
