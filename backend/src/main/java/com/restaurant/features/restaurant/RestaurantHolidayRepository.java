package com.restaurant.features.restaurant;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RestaurantHolidayRepository extends JpaRepository<RestaurantHoliday, Long> {
    Optional<RestaurantHoliday> findByHolidayDate(LocalDate date);

    List<RestaurantHoliday> findByHolidayDateGreaterThanEqualOrderByHolidayDateAsc(LocalDate date);

    boolean existsByHolidayDate(LocalDate date);
}
