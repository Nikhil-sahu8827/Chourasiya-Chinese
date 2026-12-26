package com.restaurant.features.deliveryboy;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class DeliveryAssignmentTimeoutScheduler {

    private static final Logger log = LoggerFactory.getLogger(DeliveryAssignmentTimeoutScheduler.class);

    private final DeliveryBoyService deliveryBoyService;

    public DeliveryAssignmentTimeoutScheduler(DeliveryBoyService deliveryBoyService) {
        this.deliveryBoyService = deliveryBoyService;
    }

    @Scheduled(fixedDelay = 15000, initialDelay = 30000)
    public void checkTimedOutAssignments() {
        try {
            int count = deliveryBoyService.reassignTimedOutAssignments();
            if (count > 0) {
                log.info("Auto-reassigned {} timed-out delivery boy assignments.", count);
            }
        } catch (Exception ex) {
            log.error("Failed while checking timed-out delivery boy assignments", ex);
        }
    }
}
