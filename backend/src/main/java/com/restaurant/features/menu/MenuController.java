package com.restaurant.features.menu;

import com.restaurant.features.menu.dto.MenuDtos.CategoryDto;
import com.restaurant.features.menu.dto.MenuDtos.FoodItemDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/menu")
public class MenuController {

    private final MenuService menuService;

    public MenuController(MenuService menuService) {
        this.menuService = menuService;
    }

    @GetMapping
    public ResponseEntity<List<FoodItemDto>> getMenu(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(menuService.getPublicMenu(categoryId, search));
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryDto>> getCategories() {
        return ResponseEntity.ok(menuService.getPublicCategories());
    }

    @GetMapping("/{id}")
    public ResponseEntity<FoodItemDto> getMenuItem(@PathVariable Long id) {
        return ResponseEntity.ok(menuService.getPublicMenuItem(id));
    }
}
