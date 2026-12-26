package com.restaurant.features.restaurant;

import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantSettingDto;
import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantStatusDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/restaurant")
public class RestaurantController {

    private final RestaurantService restaurantService;

    public RestaurantController(RestaurantService restaurantService) {
        this.restaurantService = restaurantService;
    }

    @GetMapping("/status")
    public ResponseEntity<RestaurantStatusDto> getStatus() {
        return ResponseEntity.ok(restaurantService.getLiveStatus());
    }

    @GetMapping("/settings")
    public ResponseEntity<RestaurantSettingDto> getSettings() {
        return ResponseEntity.ok(restaurantService.getSettingsDto());
    }
}
