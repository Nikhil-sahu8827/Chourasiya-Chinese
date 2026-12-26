package com.restaurant.features.menu;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ConflictException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.features.menu.dto.MenuDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class MenuService {

    private final FoodItemRepository foodItemRepository;
    private final FoodCategoryRepository categoryRepository;
    private volatile List<FoodItemDto> cachedPublicMenu;
    private volatile List<CategoryDto> cachedPublicCategories;

    public MenuService(
            FoodItemRepository foodItemRepository,
            FoodCategoryRepository categoryRepository
    ) {
        this.foodItemRepository = foodItemRepository;
        this.categoryRepository = categoryRepository;
    }

    @Transactional(readOnly = true)
    public List<FoodItemDto> getPublicMenu(Long categoryId, String search) {
        List<FoodItemDto> allItems = cachedPublicMenu;
        if (allItems == null) {
            allItems = foodItemRepository.findByAvailableTrueAndCategoryActiveTrueOrderByIdAsc()
                    .stream()
                    .map(FoodItemDto::from)
                    .toList();
            cachedPublicMenu = allItems;
        }
        String normalizedSearch = search == null ? "" : search.trim().toLowerCase();
        if (categoryId == null && normalizedSearch.isEmpty()) {
            return allItems;
        }
        return allItems.stream()
                .filter(item -> categoryId == null || categoryId.equals(item.categoryId()))
                .filter(item -> normalizedSearch.isEmpty()
                        || item.name().toLowerCase().contains(normalizedSearch)
                        || (item.description() != null && item.description().toLowerCase().contains(normalizedSearch)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> getPublicCategories() {
        List<CategoryDto> cached = cachedPublicCategories;
        if (cached != null) {
            return cached;
        }
        Map<Long, Long> countsByCategory = toCountMap(foodItemRepository.countAvailableItemsGroupedByCategory());
        List<CategoryDto> fresh = categoryRepository.findByActiveTrueOrderByDisplayOrderAscIdAsc()
                .stream()
                .map(cat -> CategoryDto.from(cat, countsByCategory.getOrDefault(cat.getId(), 0L)))
                .toList();
        cachedPublicCategories = fresh;
        return fresh;
    }

    public void invalidateMenuCache() {
        cachedPublicMenu = null;
        cachedPublicCategories = null;
    }

    @Transactional(readOnly = true)
    public FoodItemDto getPublicMenuItem(Long id) {
        FoodItem item = foodItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Menu item not found."));
        return FoodItemDto.from(item);
    }

    @Transactional(readOnly = true)
    public List<FoodItemDto> getAdminMenuItems(Long categoryId, String search) {
        String normalizedSearch = search == null ? "" : search.trim().toLowerCase();
        return foodItemRepository.findAllByOrderByIdAsc()
                .stream()
                .filter(item -> categoryId == null || item.getCategory().getId().equals(categoryId))
                .filter(item -> normalizedSearch.isEmpty()
                        || item.getName().toLowerCase().contains(normalizedSearch))
                .map(FoodItemDto::from)
                .toList();
    }

    @Transactional
    public FoodItemDto createMenuItem(FoodItemRequest req) {
        FoodCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected category not found."));

        FoodItem item = new FoodItem();
        applyItemFields(item, req, category);
        FoodItemDto dto = FoodItemDto.from(foodItemRepository.save(item));
        invalidateMenuCache();
        return dto;
    }

    @Transactional
    public FoodItemDto updateMenuItem(Long id, FoodItemRequest req) {
        FoodItem item = foodItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Menu item not found."));
        FoodCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected category not found."));

        applyItemFields(item, req, category);
        FoodItemDto dto = FoodItemDto.from(foodItemRepository.save(item));
        invalidateMenuCache();
        return dto;
    }

    @Transactional
    public void deleteMenuItem(Long id) {
        if (!foodItemRepository.existsById(id)) {
            throw new ResourceNotFoundException("Menu item not found.");
        }
        foodItemRepository.deleteById(id);
        invalidateMenuCache();
    }

    @Transactional
    public FoodItemDto toggleAvailability(Long id, boolean available) {
        FoodItem item = foodItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Menu item not found."));
        item.setAvailable(available);
        FoodItemDto dto = FoodItemDto.from(foodItemRepository.save(item));
        invalidateMenuCache();
        return dto;
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> getAllCategories() {
        Map<Long, Long> countsByCategory = toCountMap(foodItemRepository.countAllItemsGroupedByCategory());
        return categoryRepository.findAllByOrderByDisplayOrderAscIdAsc()
                .stream()
                .map(cat -> CategoryDto.from(cat, countsByCategory.getOrDefault(cat.getId(), 0L)))
                .toList();
    }

    private Map<Long, Long> toCountMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        for (Object[] row : rows) {
            if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                map.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
            }
        }
        return map;
    }

    @Transactional
    public CategoryDto createCategory(FoodCategoryRequest req) {
        String trimmedName = req.categoryName().trim();
        if (categoryRepository.existsByCategoryNameIgnoreCase(trimmedName)) {
            throw new ConflictException("Category already exists.");
        }

        FoodCategory category = new FoodCategory();
        category.setCategoryName(trimmedName);
        category.setDescription(req.description() != null ? req.description().trim() : null);
        category.setActive(req.active() == null || req.active());
        category.setDisplayOrder(req.displayOrder() != null ? req.displayOrder() : 0);

        FoodCategory saved = categoryRepository.save(category);
        invalidateMenuCache();
        return CategoryDto.from(saved, 0);
    }

    @Transactional
    public CategoryDto updateCategory(Long id, FoodCategoryRequest req) {
        FoodCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found."));

        String trimmedName = req.categoryName().trim();
        if (!category.getCategoryName().equalsIgnoreCase(trimmedName)
                && categoryRepository.existsByCategoryNameIgnoreCase(trimmedName)) {
            throw new ConflictException("Another category with that name already exists.");
        }

        category.setCategoryName(trimmedName);
        category.setDescription(req.description() != null ? req.description().trim() : null);
        if (req.active() != null) {
            category.setActive(req.active());
        }
        if (req.displayOrder() != null) {
            category.setDisplayOrder(req.displayOrder());
        }

        FoodCategory saved = categoryRepository.save(category);
        invalidateMenuCache();
        return CategoryDto.from(saved, foodItemRepository.countByCategoryId(saved.getId()));
    }

    @Transactional
    public void deleteCategory(Long id) {
        if (!categoryRepository.existsById(id)) {
            throw new ResourceNotFoundException("Category not found.");
        }
        if (foodItemRepository.countByCategoryId(id) > 0) {
            throw new BadRequestException("Cannot delete category containing food items. Move or delete items first.");
        }
        categoryRepository.deleteById(id);
        invalidateMenuCache();
    }

    private void applyItemFields(FoodItem item, FoodItemRequest req, FoodCategory category) {
        item.setName(req.name().trim());
        item.setDescription(req.description() != null ? req.description().trim() : null);
        item.setPrice(req.price());
        item.setImageUrl(req.imageUrl() != null && !req.imageUrl().isBlank() ? req.imageUrl().trim() : null);
        item.setCategory(category);
        item.setVeg(req.veg() == null || req.veg());
        item.setAvailable(req.available() == null || req.available());
    }
}
