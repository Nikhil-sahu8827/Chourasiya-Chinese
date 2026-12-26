package com.restaurant.features.monitoring;

import com.restaurant.features.monitoring.dto.MonitoringDtos.DashboardStatisticsDto;
import com.restaurant.features.monitoring.dto.MonitoringDtos.DatabaseUsageDto;
import com.restaurant.features.monitoring.dto.MonitoringDtos.RetentionCleanupResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class MonitoringController {

    private final MonitoringService monitoringService;

    public MonitoringController(MonitoringService monitoringService) {
        this.monitoringService = monitoringService;
    }

    @GetMapping("/dashboard/statistics")
    public ResponseEntity<DashboardStatisticsDto> getDashboardStatistics() {
        return ResponseEntity.ok(monitoringService.getDashboardStatistics());
    }

    @GetMapping("/monitoring/database-usage")
    public ResponseEntity<DatabaseUsageDto> getDatabaseUsage() {
        return ResponseEntity.ok(monitoringService.getDatabaseUsage());
    }

    @PostMapping("/monitoring/retention-cleanup")
    public ResponseEntity<RetentionCleanupResponse> triggerRetentionCleanup() {
        return ResponseEntity.ok(monitoringService.triggerRetentionCleanup());
    }
}
