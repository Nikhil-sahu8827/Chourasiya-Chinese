package com.restaurant.features.restaurant;

import com.restaurant.features.restaurant.dto.RestaurantDtos.CreateHolidayRequest;
import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantHolidayDto;
import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantScheduleDto;
import com.restaurant.features.restaurant.dto.RestaurantDtos.RestaurantSettingDto;
import com.restaurant.features.restaurant.dto.RestaurantDtos.UpdateRestaurantSettingRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/restaurant")
public class AdminRestaurantController {

    private final RestaurantService restaurantService;

    public AdminRestaurantController(RestaurantService restaurantService) {
        this.restaurantService = restaurantService;
    }

    @PutMapping("/settings")
    public ResponseEntity<RestaurantSettingDto> updateSettings(
            @Valid @RequestBody UpdateRestaurantSettingRequest req
    ) {
        return ResponseEntity.ok(restaurantService.updateSettings(req));
    }

    @GetMapping("/schedule")
    public ResponseEntity<List<RestaurantScheduleDto>> getSchedule() {
        return ResponseEntity.ok(restaurantService.getWeeklySchedule());
    }

    @PutMapping("/schedule")
    public ResponseEntity<List<RestaurantScheduleDto>> updateSchedule(
            @Valid @RequestBody List<RestaurantScheduleDto> req
    ) {
        return ResponseEntity.ok(restaurantService.updateWeeklySchedule(req));
    }

    @GetMapping("/holidays")
    public ResponseEntity<List<RestaurantHolidayDto>> getHolidays() {
        return ResponseEntity.ok(restaurantService.getUpcomingHolidays());
    }

    @PostMapping("/holidays")
    public ResponseEntity<RestaurantHolidayDto> addHoliday(
            @Valid @RequestBody CreateHolidayRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(restaurantService.addHoliday(req));
    }

    @DeleteMapping("/holidays/{id}")
    public ResponseEntity<Void> deleteHoliday(@PathVariable Long id) {
        restaurantService.deleteHoliday(id);
        return ResponseEntity.noContent().build();
    }
}
