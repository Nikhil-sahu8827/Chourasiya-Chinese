package com.restaurant.features.monitoring.dto;

import java.math.BigDecimal;
import java.time.Instant;

public final class MonitoringDtos {

    private MonitoringDtos() {}

    public record DashboardStatisticsDto(
            long totalOrdersToday,
            BigDecimal todaySales,
            long pendingOrders,
            long acceptedOrders,
            long preparingOrders,
            long readyOrders,
            long completedOrders,
            long rejectedOrders,
            long cancelledOrders
    ) {}

    public record DatabaseUsageDto(
            double databaseSizeMB,
            double storageLimitMB,
            double percentageUsed,
            String healthStatus,
            long totalActiveOrders,
            long totalActiveOrderItems,
            long totalArchivedOrders,
            String recommendation
    ) {}

    public record RetentionCleanupResponse(
            int archivedOrdersCount,
            String message,
            Instant executedAt
    ) {}
}
