package com.restaurant.features.restaurant;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.DayOfWeek;
import java.util.Optional;

public interface RestaurantScheduleRepository extends JpaRepository<RestaurantSchedule, Long> {
    Optional<RestaurantSchedule> findByDayOfWeek(DayOfWeek dayOfWeek);
}
