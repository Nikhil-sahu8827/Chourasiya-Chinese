package com.restaurant.features.monitoring;

import com.restaurant.features.monitoring.dto.MonitoringDtos.DashboardStatisticsDto;
import com.restaurant.features.monitoring.dto.MonitoringDtos.DatabaseUsageDto;
import com.restaurant.features.monitoring.dto.MonitoringDtos.RetentionCleanupResponse;
import com.restaurant.features.orders.OrderArchiveRepository;
import com.restaurant.features.orders.OrderItemRepository;
import com.restaurant.features.orders.OrderRepository;
import com.restaurant.features.orders.OrderService;
import com.restaurant.features.orders.OrderStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

@Service
public class MonitoringService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final OrderArchiveRepository orderArchiveRepository;
    private final OrderService orderService;
    private final double storageLimitMB;

    public MonitoringService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            OrderArchiveRepository orderArchiveRepository,
            OrderService orderService,
            @Value("${app.monitoring.storage-limit-mb:500}") double storageLimitMB
    ) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.orderArchiveRepository = orderArchiveRepository;
        this.orderService = orderService;
        this.storageLimitMB = storageLimitMB;
    }

    @Transactional(readOnly = true)
    public DashboardStatisticsDto getDashboardStatistics() {
        ZoneId zone = ZoneId.of("Asia/Kolkata");
        Instant startOfDay = LocalDate.now(zone).atStartOfDay(zone).toInstant();

        long totalOrdersToday = orderRepository.countByCreatedAtGreaterThanEqual(startOfDay);
        BigDecimal todaySales = orderRepository.sumSalesSince(startOfDay);
        if (todaySales == null) {
            todaySales = BigDecimal.ZERO;
        }

        return new DashboardStatisticsDto(
                totalOrdersToday,
                todaySales,
                orderRepository.countByOrderStatus(OrderStatus.PENDING),
                orderRepository.countByOrderStatus(OrderStatus.ACCEPTED),
                orderRepository.countByOrderStatus(OrderStatus.PREPARING),
                orderRepository.countByOrderStatus(OrderStatus.READY),
                orderRepository.countByOrderStatusAndCreatedAtGreaterThanEqual(OrderStatus.COMPLETED, startOfDay),
                orderRepository.countByOrderStatusAndCreatedAtGreaterThanEqual(OrderStatus.REJECTED, startOfDay),
                orderRepository.countByOrderStatusAndCreatedAtGreaterThanEqual(OrderStatus.CANCELLED, startOfDay)
        );
    }

    @Transactional(readOnly = true)
    public DatabaseUsageDto getDatabaseUsage() {
        long activeOrders = orderRepository.count();
        long activeItems = orderItemRepository.count();
        long archivedOrders = orderArchiveRepository.count();

        // Footprint estimate calibrated to schema sizes (orders ~2 KB, items ~1 KB, base/indexes ~10 MB)
        double estimatedMB = 10.0
                + (activeOrders * 0.002)
                + (activeItems * 0.001)
                + (archivedOrders * 0.0025);
        estimatedMB = Math.round(estimatedMB * 100.0) / 100.0;

        double pct = storageLimitMB > 0
                ? Math.round((estimatedMB / storageLimitMB) * 10000.0) / 100.0
                : 0.0;

        String healthStatus;
        String recommendation;
        if (pct < 70.0) {
            healthStatus = "HEALTHY";
            recommendation = "Database storage is well within safe operating limits. Automatic 30-day retention keeps the database lean.";
        } else if (pct < 90.0) {
            healthStatus = "WARNING";
            recommendation = "Database usage is approaching the configured limit. Consider running retention cleanup or upgrading your database tier.";
        } else {
            healthStatus = "CRITICAL";
            recommendation = "Storage usage is critically high. Run retention cleanup immediately and consider increasing database capacity.";
        }

        return new DatabaseUsageDto(
                estimatedMB,
                storageLimitMB,
                pct,
                healthStatus,
                activeOrders,
                activeItems,
                archivedOrders,
                recommendation
        );
    }

    @Transactional
    public RetentionCleanupResponse triggerRetentionCleanup() {
        int archived = orderService.runRetentionArchival();
        return new RetentionCleanupResponse(
                archived,
                "Retention cleanup completed successfully. Archived " + archived + " eligible orders.",
                Instant.now()
        );
    }
}
