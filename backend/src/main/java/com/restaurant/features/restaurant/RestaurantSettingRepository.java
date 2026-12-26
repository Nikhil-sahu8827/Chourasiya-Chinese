package com.restaurant.features.restaurant;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RestaurantSettingRepository extends JpaRepository<RestaurantSetting, Long> {
    Optional<RestaurantSetting> findFirstByOrderByIdAsc();
}
