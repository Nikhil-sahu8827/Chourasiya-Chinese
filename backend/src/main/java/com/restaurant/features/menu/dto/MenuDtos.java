package com.restaurant.features.menu.dto;

import com.restaurant.features.menu.FoodCategory;
import com.restaurant.features.menu.FoodItem;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public final class MenuDtos {

    private MenuDtos() {}

    public record CategoryDto(
            Long id,
            String categoryName,
            String description,
            boolean active,
            int displayOrder,
            long itemCount
    ) {
        public static CategoryDto from(FoodCategory cat, long itemCount) {
            return new CategoryDto(
                    cat.getId(),
                    cat.getCategoryName(),
                    cat.getDescription(),
                    cat.isActive(),
                    cat.getDisplayOrder(),
                    itemCount
            );
        }
    }

    public record FoodCategoryRequest(
            @NotBlank(message = "Category name is required.")
            @Size(max = 80, message = "Category name cannot exceed 80 characters.")
            String categoryName,

            @Size(max = 250, message = "Description cannot exceed 250 characters.")
            String description,

            Boolean active,
            Integer displayOrder
    ) {}

    public record FoodItemDto(
            Long id,
            String name,
            String description,
            BigDecimal price,
            String imageUrl,
            Long categoryId,
            String categoryName,
            boolean veg,
            boolean available,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static FoodItemDto from(FoodItem item) {
            return new FoodItemDto(
                    item.getId(),
                    item.getName(),
                    item.getDescription(),
                    item.getPrice(),
                    item.getImageUrl(),
                    item.getCategory().getId(),
                    item.getCategory().getCategoryName(),
                    item.isVeg(),
                    item.isAvailable(),
                    item.getCreatedAt(),
                    item.getUpdatedAt()
            );
        }
    }

    public record FoodItemRequest(
            @NotBlank(message = "Dish name is required.")
            @Size(max = 120, message = "Dish name cannot exceed 120 characters.")
            String name,

            @Size(max = 500, message = "Description cannot exceed 500 characters.")
            String description,

            @NotNull(message = "Price is required.")
            @DecimalMin(value = "1.00", message = "Price must be at least ₹1.")
            BigDecimal price,

            @Size(max = 500, message = "Image URL is too long.")
            String imageUrl,

            @NotNull(message = "Category is required.")
            Long categoryId,

            Boolean veg,
            Boolean available
    ) {}
}
