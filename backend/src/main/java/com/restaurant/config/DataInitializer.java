package com.restaurant.config;

import com.restaurant.features.offers.OfferService;
import com.restaurant.features.restaurant.RestaurantService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RestaurantService restaurantService;
    private final ChourasiyaMenuSeeder chourasiyaMenuSeeder;
    private final OfferService offerService;
    private final JdbcTemplate jdbcTemplate;

    public DataInitializer(
            RestaurantService restaurantService,
            ChourasiyaMenuSeeder chourasiyaMenuSeeder,
            OfferService offerService,
            JdbcTemplate jdbcTemplate
    ) {
        this.restaurantService = restaurantService;
        this.chourasiyaMenuSeeder = chourasiyaMenuSeeder;
        this.offerService = offerService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        // Drop legacy NOT NULL location_shared column and widen order_status from old H2 ENUM to VARCHAR(40)
        executeMigration("ALTER TABLE orders DROP COLUMN IF EXISTS location_shared");
        executeMigration("ALTER TABLE order_archives DROP COLUMN IF EXISTS location_shared");
        executeMigration("ALTER TABLE orders ALTER COLUMN order_status SET DATA TYPE VARCHAR(40)");
        executeMigration("ALTER TABLE order_archives ALTER COLUMN order_status SET DATA TYPE VARCHAR(40)");
        executeMigration("ALTER TABLE order_archive ALTER COLUMN order_status SET DATA TYPE VARCHAR(40)");
        executeMigration("ALTER TABLE users ALTER COLUMN role SET DATA TYPE VARCHAR(30)");
        executeMigration("ALTER TABLE delivery_assignments ALTER COLUMN assignment_status SET DATA TYPE VARCHAR(25)");
        executeMigration("ALTER TABLE delivery_boys ALTER COLUMN availability_status SET DATA TYPE VARCHAR(25)");
        executeMigration("ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS delivery_charge NUMERIC(10,2) NOT NULL DEFAULT 30.00");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS item_subtotal NUMERIC(10,2)");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10,2) DEFAULT 0.00");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_charge NUMERIC(10,2) DEFAULT 0.00");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS free_delivery_discount NUMERIC(10,2) DEFAULT 0.00");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS applied_offer_id BIGINT");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS applied_offer_title VARCHAR(150)");
        executeMigration("ALTER TABLE orders ADD COLUMN IF NOT EXISTS applied_offer_details VARCHAR(300)");

        // Ensure default restaurant settings and 7-day schedule exist
        restaurantService.getOrCreateSetting();
        restaurantService.ensureDefaultSchedules();

        // Seed default automatic order-based offers if none exist
        offerService.seedDefaultOffersIfEmpty();

        // Seed all 25 Chourasiya menu categories & items idempotently
        chourasiyaMenuSeeder.seedFullMenu();
    }

    private void executeMigration(String sql) {
        try {
            jdbcTemplate.execute(sql);
            log.info("Applied schema migration: {}", sql);
        } catch (Exception ex) {
            log.warn("Schema migration skipped ({}): {}", sql, ex.getMessage());
        }
    }
}
