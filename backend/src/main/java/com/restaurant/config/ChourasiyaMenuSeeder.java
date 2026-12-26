package com.restaurant.config;

import com.restaurant.features.menu.FoodCategory;
import com.restaurant.features.menu.FoodCategoryRepository;
import com.restaurant.features.menu.FoodItem;
import com.restaurant.features.menu.FoodItemRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Map;

/**
 * Idempotently seeds all 25 categories and items from the Chourasiya Fast Food & Roll House (100% Pure Veg) menu card.
 */
@Component
public class ChourasiyaMenuSeeder {

    private static final Logger log = LoggerFactory.getLogger(ChourasiyaMenuSeeder.class);

    private static final Map<String, String> CATEGORY_IMAGE_MAP = Map.ofEntries(
            Map.entry("Noodles", "/images/menu/noodles.jpg"),
            Map.entry("Fried Rice", "/images/menu/fried-rice.jpg"),
            Map.entry("Manchurian", "/images/menu/manchurian.jpg"),
            Map.entry("Maggi", "/images/menu/maggi.jpg"),
            Map.entry("Pasta", "/images/menu/pasta.jpg"),
            Map.entry("Momos", "/images/menu/momos.jpg"),
            Map.entry("Pav Bhaji", "/images/menu/pav-bhaji.jpg"),
            Map.entry("Lollipop", "/images/menu/manchurian.jpg"),
            Map.entry("Soup", "/images/menu/noodles.jpg"),
            Map.entry("Kabab Paratha", "/images/menu/paratha.jpg"),
            Map.entry("Corn", "/images/menu/pav-bhaji.jpg"),
            Map.entry("Chilli Paneer", "/images/menu/manchurian.jpg"),
            Map.entry("Peanut Chaat", "/images/menu/pav-bhaji.jpg"),
            Map.entry("Sandwich", "/images/menu/sandwich.jpg"),
            Map.entry("Paratha", "/images/menu/paratha.jpg"),
            Map.entry("Roll's", "/images/menu/rolls.jpg"),
            Map.entry("Soya Chaap", "/images/menu/manchurian.jpg"),
            Map.entry("Chilli Potato", "/images/menu/chilli-potato.jpg"),
            Map.entry("Korean Ramen", "/images/menu/noodles.jpg"),
            Map.entry("Pizza Menu", "/images/menu/sandwich.jpg"),
            Map.entry("Cold Coffee", "/images/menu/burger-fries.jpg"),
            Map.entry("French Fries", "/images/menu/chilli-potato.jpg"),
            Map.entry("Burger", "/images/menu/burger-fries.jpg"),
            Map.entry("Chole Kulche", "/images/menu/pav-bhaji.jpg"),
            Map.entry("Chana Special", "/images/menu/pav-bhaji.jpg")
    );

    private final FoodCategoryRepository categoryRepository;
    private final FoodItemRepository foodItemRepository;

    public ChourasiyaMenuSeeder(
            FoodCategoryRepository categoryRepository,
            FoodItemRepository foodItemRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.foodItemRepository = foodItemRepository;
    }

    @Transactional
    public void seedFullMenu() {
        int addedCategories = 0;
        int addedItems = 0;

        // 1. Noodles (Half / Full)
        FoodCategory noodles = ensureCategory("Noodles", "Wok-tossed 100% pure veg Chinese noodles", 1);
        addedItems += addHalfFull(noodles, "Veg Noodles", 60, 110);
        addedItems += addHalfFull(noodles, "Veg Spicy Noodles", 70, 130);
        addedItems += addHalfFull(noodles, "Hakka Noodles", 70, 130);
        addedItems += addHalfFull(noodles, "Schezwan Noodles", 80, 150);
        addedItems += addHalfFull(noodles, "Chilli Garlic Noodles", 100, 180);
        addedItems += addHalfFull(noodles, "Soya Noodles", 90, 170);
        addedItems += addHalfFull(noodles, "Chilli Crispy Noodles", 100, 180);
        addedItems += addHalfFull(noodles, "Paneer Noodles", 110, 190);
        addedItems += addHalfFull(noodles, "Dry Fruit Noodles", 120, 200);
        addedItems += addHalfFull(noodles, "Singapuri Noodles", 110, 200);
        addedItems += addHalfFull(noodles, "Thai Noodles", 120, 200);
        addedItems += addHalfFull(noodles, "Chowmein", 80, 150);
        addedItems += addHalfFull(noodles, "Veg Noodles With Manchurian", 90, 170);
        addedItems += addHalfFull(noodles, "Hakka With Manchurian", 100, 180);
        addedItems += addHalfFull(noodles, "Schezwan With Manchurian", 100, 180);
        addedItems += addHalfFull(noodles, "Chilli Garlic With Manchurian", 120, 200);
        addedItems += addHalfFull(noodles, "Paneer Noodles With Manchurian", 130, 210);
        addedItems += addHalfFull(noodles, "Chinese Bhel", 120, 240);
        addedItems += addHalfFull(noodles, "Noodles With Pasta", 90, 160);

        // 2. Fried Rice (Half / Full)
        FoodCategory friedRice = ensureCategory("Fried Rice", "Aromatic stir-fried rice & biryani specials", 2);
        addedItems += addHalfFull(friedRice, "Veg Fried Rice", 60, 110);
        addedItems += addHalfFull(friedRice, "Plain Rice", 50, 100);
        addedItems += addHalfFull(friedRice, "Jeera Rice", 70, 140);
        addedItems += addHalfFull(friedRice, "Schezwan Fried Rice", 80, 150);
        addedItems += addHalfFull(friedRice, "Garlic Tadka Fried Rice", 100, 180);
        addedItems += addHalfFull(friedRice, "Soya Fried Rice", 90, 170);
        addedItems += addHalfFull(friedRice, "Paneer Fried Rice", 120, 200);
        addedItems += addHalfFull(friedRice, "Dry Fruit Fried Rice", 120, 220);
        addedItems += addHalfFull(friedRice, "Pineapple Fried Rice", 100, 180);
        addedItems += addHalfFull(friedRice, "Rice with Manchurian", 90, 170);
        addedItems += addHalfFull(friedRice, "Schezwan Rice with Manchurian", 100, 180);
        addedItems += addHalfFull(friedRice, "Paneer Rice with Manchurian", 130, 240);
        addedItems += addHalfFull(friedRice, "Garlic Rice with Manchurian", 120, 200);
        addedItems += addHalfFull(friedRice, "Veg Biryani", 90, 170);

        // 3. Manchurian (Half / Full)
        FoodCategory manchurian = ensureCategory("Manchurian", "Crispy veg Manchurian in gravy, semi-gravy & dry styles", 3);
        addedItems += addHalfFull(manchurian, "Gravy Manchurian", 60, 110);
        addedItems += addHalfFull(manchurian, "Gravy Schezwan Manchurian", 70, 120);
        addedItems += addHalfFull(manchurian, "Semi Gravy Manchurian", 80, 150);
        addedItems += addHalfFull(manchurian, "Semi Gravy Schezwan Manchurian", 90, 160);
        addedItems += addHalfFull(manchurian, "Dry Manchurian", 100, 180);
        addedItems += addHalfFull(manchurian, "Dry Manchurian Spicy Schezwan", 120, 200);
        addedItems += addHalfFull(manchurian, "Manchurian Kothe", 130, 240);
        addedItems += addHalfFull(manchurian, "Chilli Garlic Dry Manchurian", 120, 200);

        // 4. Maggi
        FoodCategory maggi = ensureCategory("Maggi", "Hot & loaded street-style Maggi bowls", 4);
        addedItems += addSingle(maggi, "Plain Maggi", 60);
        addedItems += addSingle(maggi, "Veg Masala Maggi", 80);
        addedItems += addSingle(maggi, "Double Masala Maggi", 90);
        addedItems += addSingle(maggi, "Schezwan Maggi", 90);
        addedItems += addSingle(maggi, "Chilli Garlic Maggi", 100);
        addedItems += addSingle(maggi, "Cheese Maggi", 90);
        addedItems += addSingle(maggi, "Paneer Maggi", 110);
        addedItems += addSingle(maggi, "Paneer Cheese Maggi", 120);
        addedItems += addSingle(maggi, "Paneer Cheese Corn Maggi", 150);

        // 5. Pasta (Half / Full)
        FoodCategory pasta = ensureCategory("Pasta", "Creamy white, tangy red & mix sauce pasta", 5);
        addedItems += addHalfFull(pasta, "White Sauce Pasta", 100, 180);
        addedItems += addHalfFull(pasta, "Red Sauce Pasta", 100, 180);
        addedItems += addHalfFull(pasta, "Mix Sauce Pasta", 110, 190);
        addedItems += addHalfFull(pasta, "Veg Pasta", 70, 130);

        // 6. Momos (Steam / Fried)
        FoodCategory momos = ensureCategory("Momos", "Steamed, fried & kurkure momos with spicy chutney", 6);
        addedItems += addSingle(momos, "Veg Momos (Steam)", 60);
        addedItems += addSingle(momos, "Veg Momos (Fried)", 60);
        addedItems += addSingle(momos, "Paneer Momos (Steam)", 80);
        addedItems += addSingle(momos, "Paneer Momos (Fried)", 80);
        addedItems += addSingle(momos, "Veg Cheese Momos (Steam)", 90);
        addedItems += addSingle(momos, "Veg Cheese Momos (Fried)", 90);
        addedItems += addSingle(momos, "Cheese Corn Momos (Steam)", 100);
        addedItems += addSingle(momos, "Cheese Corn Momos (Fried)", 100);
        addedItems += addSingle(momos, "Kurkure Momos (Fried)", 130);
        addedItems += addSingle(momos, "Fried Momos with Manchow Soup", 100);

        // 7. Pav Bhaji
        FoodCategory pavBhaji = ensureCategory("Pav Bhaji", "Buttery Mumbai-style Pav Bhaji", 7);
        addedItems += addSingle(pavBhaji, "Butter Pav Bhaji", 70);
        addedItems += addSingle(pavBhaji, "Cheese Pav Bhaji", 90);
        addedItems += addSingle(pavBhaji, "Paneer Butter Pav Bhaji", 110);
        addedItems += addSingle(pavBhaji, "Extra Pav (1 Pc.)", 20);
        addedItems += addSingle(pavBhaji, "Extra Pav (2 Pc.)", 30);

        // 8. Lollipop
        FoodCategory lollipop = ensureCategory("Lollipop", "Crispy veg lollipops & kabab starters", 8);
        addedItems += addSingle(lollipop, "Veg Lollipop", 100);
        addedItems += addSingle(lollipop, "Paneer Lollipop", 120);
        addedItems += addSingle(lollipop, "Veg Cheese Lollipop", 120);
        addedItems += addSingle(lollipop, "Hara Bhara Kabab", 100);
        addedItems += addSingle(lollipop, "Dahi Kabab", 130);

        // 9. Soup (Half / Full)
        FoodCategory soup = ensureCategory("Soup", "Hot & comforting Chinese & classic soups", 9);
        addedItems += addHalfFull(soup, "Veg Manchow Soup", 50, 90);
        addedItems += addHalfFull(soup, "Hot & Sour Soup", 50, 90);
        addedItems += addHalfFull(soup, "Sweet Corn Soup", 60, 100);
        addedItems += addHalfFull(soup, "Tomato Soup", 50, 90);
        addedItems += addHalfFull(soup, "Lemon Coriander Soup", 60, 100);

        // 10. Kabab Paratha
        FoodCategory kababParatha = ensureCategory("Kabab Paratha", "Flavorful veg kabab paratha wraps", 10);
        addedItems += addSingle(kababParatha, "Veg Kabab Paratha", 70);
        addedItems += addSingle(kababParatha, "Veg Paneer Kabab Paratha", 90);
        addedItems += addSingle(kababParatha, "Cheese Kabab Paratha", 100);

        // 11. Corn (Half / Full)
        FoodCategory corn = ensureCategory("Corn", "Crispy, sweet & spicy corn chaats", 11);
        addedItems += addHalfFull(corn, "Sweet Corn", 70, 130);
        addedItems += addHalfFull(corn, "Crispy Corn", 80, 150);
        addedItems += addHalfFull(corn, "Kurkure Crispy Corn", 90, 170);
        addedItems += addSingle(corn, "Sweet Corn Chaat (Full)", 130);
        addedItems += addSingle(corn, "Crispy Corn Chaat (Full)", 150);

        // 12. Chilli Paneer (Half / Full)
        FoodCategory chilliPaneer = ensureCategory("Chilli Paneer", "Wok-tossed cottage cheese in spicy sauces", 12);
        addedItems += addHalfFull(chilliPaneer, "Chilli Paneer Gravy", 110, 200);
        addedItems += addHalfFull(chilliPaneer, "Chilli Paneer Semi", 130, 240);
        addedItems += addHalfFull(chilliPaneer, "Chilli Paneer Dry", 140, 250);
        addedItems += addHalfFull(chilliPaneer, "Paneer 65", 120, 200);

        // 13. Peanut Chaat
        FoodCategory peanutChaat = ensureCategory("Peanut Chaat", "Crunchy & tangy roasted peanut chaats", 13);
        addedItems += addSingle(peanutChaat, "Sweet Peanut", 80);
        addedItems += addSingle(peanutChaat, "Peanut Garlic", 120);
        addedItems += addSingle(peanutChaat, "Peanut Chaat", 100);

        // 14. Sandwich
        FoodCategory sandwich = ensureCategory("Sandwich", "Grilled, masala & cheese-loaded sandwiches", 14);
        addedItems += addSingle(sandwich, "Aloo Masala Sandwich", 60);
        addedItems += addSingle(sandwich, "Veg Aloo Masala Sandwich", 70);
        addedItems += addSingle(sandwich, "Veg Aloo Masala Cheese Sandwich", 80);
        addedItems += addSingle(sandwich, "Veg Grilled Sandwich", 80);
        addedItems += addSingle(sandwich, "Cheese Chutney Sandwich", 90);
        addedItems += addSingle(sandwich, "Paneer Sandwich", 100);
        addedItems += addSingle(sandwich, "Paneer Cheese Sandwich", 120);
        addedItems += addSingle(sandwich, "Paneer Cheese Corn Sandwich", 130);
        addedItems += addSingle(sandwich, "Paneer Schezwan Sandwich", 120);
        addedItems += addSingle(sandwich, "Mayo Masala Sandwich", 100);
        addedItems += addSingle(sandwich, "Veg Cheese Sandwich", 80);
        addedItems += addSingle(sandwich, "Masala Cheese Sandwich", 90);
        addedItems += addSingle(sandwich, "Jumbo Sandwich", 130);
        addedItems += addSingle(sandwich, "Bombay Kachha Sandwich", 80);
        addedItems += addSingle(sandwich, "Garlic Masala Sandwich", 90);

        // 15. Paratha
        FoodCategory paratha = ensureCategory("Paratha", "Freshly griddled stuffed & plain parathas", 15);
        addedItems += addSingle(paratha, "Plain Paratha", 30);
        addedItems += addSingle(paratha, "Aloo Paratha", 40);
        addedItems += addSingle(paratha, "Sev Paratha", 40);
        addedItems += addSingle(paratha, "Onion Paratha", 40);
        addedItems += addSingle(paratha, "Aloo Cheese Paratha", 60);
        addedItems += addSingle(paratha, "Onion Cheese Paratha", 60);
        addedItems += addSingle(paratha, "Sev Cheese Paratha", 70);
        addedItems += addSingle(paratha, "Paneer Paratha", 70);
        addedItems += addSingle(paratha, "Paneer Cheese Paratha", 90);
        addedItems += addSingle(paratha, "Mix Paratha", 100);
        addedItems += addSingle(paratha, "Cheese Paratha", 80);
        addedItems += addSingle(paratha, "Sev Tomato Mix Paratha", 70);

        // 16. Roll's
        FoodCategory rolls = ensureCategory("Roll's", "Stuffed kathi rolls, tikka rolls & chowmein rolls", 16);
        addedItems += addSingle(rolls, "Veg Roll", 60);
        addedItems += addSingle(rolls, "Veg Cheese Roll", 80);
        addedItems += addSingle(rolls, "Veg Cheese Schezwan Roll", 90);
        addedItems += addSingle(rolls, "Aloo Tikki Corn Roll", 80);
        addedItems += addSingle(rolls, "Aloo Tikki Cheese Roll", 90);
        addedItems += addSingle(rolls, "Paneer Roll", 100);
        addedItems += addSingle(rolls, "Paneer Cheese Roll", 120);
        addedItems += addSingle(rolls, "Veg Manchurian Roll", 80);
        addedItems += addSingle(rolls, "Singapuri Roll", 80);
        addedItems += addSingle(rolls, "Onion Cheese Roll", 80);
        addedItems += addSingle(rolls, "Paneer Tikka Roll", 120);
        addedItems += addSingle(rolls, "Paneer Tikka Cheese Roll", 150);
        addedItems += addSingle(rolls, "Chowmein Roll", 100);

        // 17. Soya Chaap
        FoodCategory soyaChaap = ensureCategory("Soya Chaap", "Protein-rich masala & chilli soya chaap", 17);
        addedItems += addSingle(soyaChaap, "Masala Soya Chaap", 120);
        addedItems += addSingle(soyaChaap, "Chilli Soya Chaap Gravy", 140);
        addedItems += addSingle(soyaChaap, "Chilli Soya Badi", 150);
        addedItems += addSingle(soyaChaap, "Dry Chilli Soya Chaap", 150);
        addedItems += addSingle(soyaChaap, "Dry Chilli Cheese Soya Chaap", 160);

        // 18. Chilli Potato (Half / Full)
        FoodCategory chilliPotato = ensureCategory("Chilli Potato", "Crispy potato fingers in spicy & honey glazes", 18);
        addedItems += addHalfFull(chilliPotato, "Chilli Potato", 100, 180);
        addedItems += addHalfFull(chilliPotato, "Chilli Garlic Potato", 110, 190);
        addedItems += addHalfFull(chilliPotato, "Schezwan Chilli Potato", 120, 200);
        addedItems += addHalfFull(chilliPotato, "Green Chilli Potato", 100, 180);
        addedItems += addHalfFull(chilliPotato, "Honey Chilli Potato", 120, 210);

        // 19. Korean Ramen
        FoodCategory koreanRamen = ensureCategory("Korean Ramen", "Authentic fiery & cheesy Korean ramen bowls", 19);
        addedItems += addSingle(koreanRamen, "Spicy Korean Ramen", 100);
        addedItems += addSingle(koreanRamen, "Hot & Spicy Ramen", 120);
        addedItems += addSingle(koreanRamen, "Korean Veg Ramen", 120);
        addedItems += addSingle(koreanRamen, "BBQ Veg Ramen", 120);
        addedItems += addSingle(koreanRamen, "Korean Kimchi Ramen", 130);
        addedItems += addSingle(koreanRamen, "Korean Cheese Ramen", 130);

        // 20. Pizza Menu
        FoodCategory pizza = ensureCategory("Pizza Menu", "Freshly baked pure veg pizzas", 20);
        addedItems += addSingle(pizza, "Veg Pizza", 90);
        addedItems += addSingle(pizza, "Veg Spice Pizza", 100);
        addedItems += addSingle(pizza, "Veg Cheese Pizza", 120);
        addedItems += addSingle(pizza, "Double Cheese Pizza", 160);
        addedItems += addSingle(pizza, "Onion Pizza", 90);
        addedItems += addSingle(pizza, "Onion Spice Pizza", 100);
        addedItems += addSingle(pizza, "Onion Cheese Pizza", 120);
        addedItems += addSingle(pizza, "Capsicum Pizza", 100);
        addedItems += addSingle(pizza, "Capsicum Cheese Pizza", 120);
        addedItems += addSingle(pizza, "Onion With Capsicum Pizza", 120);
        addedItems += addSingle(pizza, "Tomato Pizza", 100);
        addedItems += addSingle(pizza, "Tomato Cheese Pizza", 120);
        addedItems += addSingle(pizza, "Corn Pizza", 100);
        addedItems += addSingle(pizza, "Sweet Corn Pizza", 120);
        addedItems += addSingle(pizza, "Corn Cheese Pizza", 150);
        addedItems += addSingle(pizza, "Sweet Corn Cheese Pizza", 150);
        addedItems += addSingle(pizza, "Paneer Pizza", 150);
        addedItems += addSingle(pizza, "Paneer Cheese Pizza", 170);
        addedItems += addSingle(pizza, "Paneer With Onion Pizza", 170);
        addedItems += addSingle(pizza, "Paneer With Onion Cheese Pizza", 200);
        addedItems += addSingle(pizza, "Paneer With Capsicum Pizza", 200);
        addedItems += addSingle(pizza, "Paneer Corn Pizza", 200);
        addedItems += addSingle(pizza, "Paneer Cheese Corn Pizza", 220);
        addedItems += addSingle(pizza, "Mix Cheese Pizza", 250);

        // 21. Cold Coffee & Beverages
        FoodCategory coldCoffee = ensureCategory("Cold Coffee", "Hot coffee, cold coffee & kulhad chai", 21);
        addedItems += addSingle(coldCoffee, "Hot Coffee", 30);
        addedItems += addSingle(coldCoffee, "Cold Coffee", 70);
        addedItems += addSingle(coldCoffee, "Kulhad Chai", 20);

        // 22. French Fries
        FoodCategory fries = ensureCategory("French Fries", "Crispy golden salted, peri peri & cheese fries", 22);
        addedItems += addSingle(fries, "Plain French Fries", 70);
        addedItems += addSingle(fries, "Salted French Fries", 60);
        addedItems += addSingle(fries, "Peri Peri French Fries", 90);
        addedItems += addSingle(fries, "Indori French Fries", 100);
        addedItems += addSingle(fries, "Cheese French Fries", 110);

        // 23. Burger
        FoodCategory burger = ensureCategory("Burger", "Crispy tikki & cheese-loaded burgers", 23);
        addedItems += addSingle(burger, "Aloo Tikki Burger", 60);
        addedItems += addSingle(burger, "Aloo Tikki Cheese Burger", 80);
        addedItems += addSingle(burger, "Veg Cheese Burger", 80);
        addedItems += addSingle(burger, "Cheese Burger", 80);
        addedItems += addSingle(burger, "Indori Burger", 100);

        // 24. Chole Kulche
        FoodCategory choleKulche = ensureCategory("Chole Kulche", "Buttery Amritsari-style Chole Kulche", 24);
        addedItems += addSingle(choleKulche, "Butter Chole Kulche", 80);
        addedItems += addSingle(choleKulche, "Paneer Chole Kulche", 100);
        addedItems += addSingle(choleKulche, "Cheese Chole Kulche", 100);
        addedItems += addSingle(choleKulche, "Extra Kulche", 30);

        // 25. Chana Special
        FoodCategory chanaSpecial = ensureCategory("Chana Special", "Spicy roasted chana & chat specials", 25);
        addedItems += addSingle(chanaSpecial, "Chana Roast", 100);
        addedItems += addSingle(chanaSpecial, "Chilli Chana Roast", 120);
        addedItems += addSingle(chanaSpecial, "Chana Chat Masala", 120);

        if (addedItems > 0 || addedCategories > 0) {
            log.info("ChourasiyaMenuSeeder added {} new menu items across 25 categories.", addedItems);
        }

        // Backfill missing images on any existing items using their category image
        int updatedImages = 0;
        for (FoodItem item : foodItemRepository.findAllByOrderByIdAsc()) {
            if (item.getImageUrl() == null || item.getImageUrl().isBlank()) {
                String catName = item.getCategory() != null ? item.getCategory().getCategoryName() : null;
                String mappedImage = resolveImageForCategory(catName);
                if (mappedImage != null) {
                    item.setImageUrl(mappedImage);
                    foodItemRepository.save(item);
                    updatedImages++;
                }
            }
        }
        if (updatedImages > 0) {
            log.info("ChourasiyaMenuSeeder updated {} existing menu items with category images.", updatedImages);
        }
    }

    private String resolveImageForCategory(String categoryName) {
        if (categoryName == null) return "/images/menu/noodles.jpg";
        for (Map.Entry<String, String> entry : CATEGORY_IMAGE_MAP.entrySet()) {
            if (entry.getKey().equalsIgnoreCase(categoryName.trim())) {
                return entry.getValue();
            }
        }
        if (categoryName.toLowerCase().contains("noodle")) return "/images/menu/noodles.jpg";
        if (categoryName.toLowerCase().contains("rice")) return "/images/menu/fried-rice.jpg";
        if (categoryName.toLowerCase().contains("momo")) return "/images/menu/momos.jpg";
        return "/images/menu/manchurian.jpg";
    }

    private FoodCategory ensureCategory(String name, String description, int displayOrder) {
        return categoryRepository.findByCategoryNameIgnoreCase(name)
                .orElseGet(() -> {
                    FoodCategory category = new FoodCategory();
                    category.setCategoryName(name);
                    category.setDescription(description);
                    category.setDisplayOrder(displayOrder);
                    category.setActive(true);
                    return categoryRepository.save(category);
                });
    }

    private int addHalfFull(FoodCategory category, String baseName, double halfPrice, double fullPrice) {
        int count = 0;
        count += addSingle(category, baseName + " (Half)", halfPrice);
        count += addSingle(category, baseName + " (Full)", fullPrice);
        return count;
    }

    private int addSingle(FoodCategory category, String name, double price) {
        if (foodItemRepository.existsByNameIgnoreCase(name)) {
            return 0;
        }
        FoodItem item = new FoodItem();
        item.setCategory(category);
        item.setName(name);
        item.setDescription("100% Pure Veg • Chourasiya Fast Food & Roll House");
        item.setPrice(BigDecimal.valueOf(price));
        item.setImageUrl(resolveImageForCategory(category.getCategoryName()));
        item.setVeg(true);
        item.setAvailable(true);
        foodItemRepository.save(item);
        return 1;
    }
}
