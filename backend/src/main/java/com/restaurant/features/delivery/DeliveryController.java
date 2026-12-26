package com.restaurant.features.delivery;

import com.restaurant.features.delivery.dto.DeliveryDtos.CheckEligibilityRequest;
import com.restaurant.features.delivery.dto.DeliveryDtos.DeliveryEligibilityResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/delivery")
public class DeliveryController {

    private final DeliveryEligibilityService deliveryEligibilityService;

    public DeliveryController(DeliveryEligibilityService deliveryEligibilityService) {
        this.deliveryEligibilityService = deliveryEligibilityService;
    }

    @PostMapping("/check-eligibility")
    public ResponseEntity<DeliveryEligibilityResponse> checkEligibility(
            @Valid @RequestBody CheckEligibilityRequest request
    ) {
        return ResponseEntity.ok(
                deliveryEligibilityService.checkEligibility(request.latitude(), request.longitude())
        );
    }
}
