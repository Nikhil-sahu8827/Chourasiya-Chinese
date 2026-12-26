package com.restaurant.features.menu;

import com.restaurant.features.menu.dto.MenuDtos.CategoryDto;
import com.restaurant.features.menu.dto.MenuDtos.FoodCategoryRequest;
import com.restaurant.features.menu.dto.MenuDtos.FoodItemDto;
import com.restaurant.features.menu.dto.MenuDtos.FoodItemRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/menu")
public class AdminMenuController {

    private final MenuService menuService;
    private final StorageService storageService;

    public AdminMenuController(MenuService menuService, StorageService storageService) {
        this.menuService = menuService;
        this.storageService = storageService;
    }

    @GetMapping("/items")
    public ResponseEntity<List<FoodItemDto>> getAllItems(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(menuService.getAdminMenuItems(categoryId, search));
    }

    @PostMapping
    public ResponseEntity<FoodItemDto> createItem(@Valid @RequestBody FoodItemRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(menuService.createMenuItem(req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<FoodItemDto> updateItem(
            @PathVariable Long id,
            @Valid @RequestBody FoodItemRequest req
    ) {
        return ResponseEntity.ok(menuService.updateMenuItem(id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteItem(@PathVariable Long id) {
        menuService.deleteMenuItem(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/availability")
    public ResponseEntity<FoodItemDto> toggleAvailability(
            @PathVariable Long id,
            @RequestParam boolean available
    ) {
        return ResponseEntity.ok(menuService.toggleAvailability(id, available));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<Map<String, String>> uploadImage(@RequestParam("file") MultipartFile file) {
        String imageUrl = storageService.storeImage(file);
        return ResponseEntity.ok(Map.of("imageUrl", imageUrl));
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryDto>> getAllCategories() {
        return ResponseEntity.ok(menuService.getAllCategories());
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryDto> createCategory(@Valid @RequestBody FoodCategoryRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(menuService.createCategory(req));
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<CategoryDto> updateCategory(
            @PathVariable Long id,
            @Valid @RequestBody FoodCategoryRequest req
    ) {
        return ResponseEntity.ok(menuService.updateCategory(id, req));
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id) {
        menuService.deleteCategory(id);
        return ResponseEntity.noContent().build();
    }
}
