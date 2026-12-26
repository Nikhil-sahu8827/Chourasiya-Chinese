package com.restaurant.features.orders;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class OrderRetentionScheduler {

    private static final Logger log = LoggerFactory.getLogger(OrderRetentionScheduler.class);

    private final OrderService orderService;

    public OrderRetentionScheduler(OrderService orderService) {
        this.orderService = orderService;
    }

    /**
     * Runs every hour (and 60s after startup) to permanently delete orders older than 2 days (48 hours) from the database.
     */
    @Scheduled(fixedDelay = 3600000, initialDelay = 60000)
    public void scheduledTwoDayOrderPurge() {
        try {
            int deleted = orderService.cleanupExpiredOrders();
            if (deleted > 0) {
                log.info("Scheduled 2-day order purge completed. Permanently deleted {} expired orders.", deleted);
            }
        } catch (Exception ex) {
            log.error("Failed during scheduled 2-day order purge", ex);
        }
    }

    /**
     * Runs daily at 3:00 AM as a fallback retention cleanup.
     */
    @Scheduled(cron = "0 0 3 * * *")
    public void scheduledRetentionArchival() {
        try {
            int deleted = orderService.cleanupExpiredOrders();
            if (deleted > 0) {
                log.info("Daily 3:00 AM 2-day retention purge completed. Deleted {} orders.", deleted);
            }
        } catch (Exception ex) {
            log.error("Failed during scheduled daily retention purge", ex);
        }
    }
}
