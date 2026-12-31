package com.restaurant.features.offers;

import com.restaurant.features.offers.dto.OfferDtos.OfferDto;
import com.restaurant.features.offers.dto.OfferDtos.SaveOfferRequest;
import com.restaurant.features.offers.dto.OfferDtos.UpdateDeliveryChargeRequest;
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

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/offers")
public class AdminOfferController {

    private final OfferService offerService;

    public AdminOfferController(OfferService offerService) {
        this.offerService = offerService;
    }

    @GetMapping
    public ResponseEntity<List<OfferDto>> getAllOffers() {
        return ResponseEntity.ok(offerService.getAllOffersForAdmin());
    }

    @PostMapping
    public ResponseEntity<OfferDto> createOffer(@Valid @RequestBody SaveOfferRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(offerService.createOffer(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<OfferDto> updateOffer(
            @PathVariable Long id,
            @Valid @RequestBody SaveOfferRequest request
    ) {
        return ResponseEntity.ok(offerService.updateOffer(id, request));
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<OfferDto> toggleOffer(
            @PathVariable Long id,
            @RequestParam(required = false) Boolean active
    ) {
        return ResponseEntity.ok(offerService.toggleOfferStatus(id, active));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOffer(@PathVariable Long id) {
        offerService.deleteOffer(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/delivery-charge")
    public ResponseEntity<Map<String, BigDecimal>> updateDeliveryCharge(
            @Valid @RequestBody UpdateDeliveryChargeRequest request
    ) {
        BigDecimal updated = offerService.updateBaseDeliveryCharge(request.deliveryCharge());
        return ResponseEntity.ok(Map.of("deliveryCharge", updated));
    }
}
