package com.restaurant.features.offers;

import com.restaurant.features.offers.dto.OfferDtos.ActiveOffersResponse;
import com.restaurant.features.offers.dto.OfferDtos.OfferEvaluationDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/offers")
public class OfferController {

    private final OfferService offerService;

    public OfferController(OfferService offerService) {
        this.offerService = offerService;
    }

    @GetMapping("/active")
    public ResponseEntity<ActiveOffersResponse> getActiveOffers() {
        return ResponseEntity.ok(offerService.getActiveOffersForCustomers());
    }

    @GetMapping("/evaluate")
    public ResponseEntity<OfferEvaluationDto> evaluateOffer(
            @RequestParam(name = "subtotal", defaultValue = "0") BigDecimal subtotal
    ) {
        return ResponseEntity.ok(offerService.evaluateBestOffer(subtotal));
    }
}
