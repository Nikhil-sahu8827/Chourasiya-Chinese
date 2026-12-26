package com.restaurant.features.menu;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface FoodItemRepository extends JpaRepository<FoodItem, Long> {

    @EntityGraph(attributePaths = "category")
    List<FoodItem> findAllByOrderByIdAsc();

    @EntityGraph(attributePaths = "category")
    List<FoodItem> findByAvailableTrueAndCategoryActiveTrueOrderByIdAsc();

    @EntityGraph(attributePaths = "category")
    Optional<FoodItem> findWithCategoryById(Long id);

    long countByCategoryId(Long categoryId);

    long countByCategoryIdAndAvailableTrue(Long categoryId);

    @Query("SELECT f.category.id, COUNT(f) FROM FoodItem f WHERE f.available = true GROUP BY f.category.id")
    List<Object[]> countAvailableItemsGroupedByCategory();

    @Query("SELECT f.category.id, COUNT(f) FROM FoodItem f GROUP BY f.category.id")
    List<Object[]> countAllItemsGroupedByCategory();

    boolean existsByNameIgnoreCase(String name);
}
