package com.restaurant.features.menu;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FoodCategoryRepository extends JpaRepository<FoodCategory, Long> {
    List<FoodCategory> findByActiveTrueOrderByDisplayOrderAscIdAsc();

    List<FoodCategory> findAllByOrderByDisplayOrderAscIdAsc();

    boolean existsByCategoryNameIgnoreCase(String categoryName);

    Optional<FoodCategory> findByCategoryNameIgnoreCase(String categoryName);
}
