package com.restaurant.features.offers;

import com.restaurant.features.offers.dto.OfferDtos.OfferEvaluationDto;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSettingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class OfferServiceTest {

    private OfferService offerService;
    private List<Offer> defaultOffers;
    private final Instant now = Instant.parse("2026-12-31T10:00:00Z");

    @BeforeEach
    void setUp() {
        offerService = new OfferService(
                Mockito.mock(OfferRepository.class),
                Mockito.mock(RestaurantService.class),
                Mockito.mock(RestaurantSettingRepository.class)
        );

        Offer o300 = new Offer();
        o300.setId(1L);
        o300.setTitle("Order ₹300 or more – Free Delivery");
        o300.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        o300.setDiscountType(DiscountType.NONE);
        o300.setDiscountValue(BigDecimal.ZERO);
        o300.setMinOrderAmount(BigDecimal.valueOf(300));
        o300.setFreeDelivery(true);
        o300.setPriority(10);
        o300.setActive(true);

        Offer o400 = new Offer();
        o400.setId(2L);
        o400.setTitle("Order ₹400 or more – ₹10 OFF + Free Delivery");
        o400.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        o400.setDiscountType(DiscountType.FLAT);
        o400.setDiscountValue(BigDecimal.valueOf(10));
        o400.setMinOrderAmount(BigDecimal.valueOf(400));
        o400.setFreeDelivery(true);
        o400.setPriority(20);
        o400.setActive(true);

        Offer o500 = new Offer();
        o500.setId(3L);
        o500.setTitle("Order ₹500 or more – ₹20 OFF + Free Delivery");
        o500.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        o500.setDiscountType(DiscountType.FLAT);
        o500.setDiscountValue(BigDecimal.valueOf(20));
        o500.setMinOrderAmount(BigDecimal.valueOf(500));
        o500.setFreeDelivery(true);
        o500.setPriority(30);
        o500.setActive(true);

        defaultOffers = List.of(o300, o400, o500);
    }

    @Test
    void below300_chargesDeliveryAndNoDiscount() {
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(250), BigDecimal.valueOf(30), defaultOffers, now
        );
        assertEquals(new BigDecimal("0.00"), eval.discountAmount());
        assertEquals(new BigDecimal("30.00"), eval.deliveryCharge());
        assertEquals(new BigDecimal("0.00"), eval.freeDeliveryDiscount());
        assertEquals(new BigDecimal("280.00"), eval.finalPayableAmount());
        assertNull(eval.appliedOfferId());
        assertNotNull(eval.nextOfferHint());
        assertEquals(new BigDecimal("50.00"), eval.nextOfferHint().amountNeeded());
    }

    @Test
    void at300_appliesFreeDeliveryOnly() {
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(300), BigDecimal.valueOf(30), defaultOffers, now
        );
        assertEquals(new BigDecimal("0.00"), eval.discountAmount());
        assertEquals(new BigDecimal("30.00"), eval.deliveryCharge());
        assertEquals(new BigDecimal("30.00"), eval.freeDeliveryDiscount());
        assertEquals(new BigDecimal("300.00"), eval.finalPayableAmount());
        assertEquals(1L, eval.appliedOfferId());
    }

    @Test
    void at450_appliesHighestEligible400OfferOnly() {
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(450), BigDecimal.valueOf(30), defaultOffers, now
        );
        assertEquals(new BigDecimal("10.00"), eval.discountAmount());
        assertEquals(new BigDecimal("30.00"), eval.freeDeliveryDiscount());
        assertEquals(new BigDecimal("440.00"), eval.finalPayableAmount());
        assertEquals(2L, eval.appliedOfferId());
    }

    @Test
    void at600_applies500OfferOnlyWithoutCombining() {
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(600), BigDecimal.valueOf(30), defaultOffers, now
        );
        assertEquals(new BigDecimal("20.00"), eval.discountAmount());
        assertEquals(new BigDecimal("30.00"), eval.freeDeliveryDiscount());
        assertEquals(new BigDecimal("580.00"), eval.finalPayableAmount());
        assertEquals(3L, eval.appliedOfferId());
    }

    @Test
    void percentagePromoWithHigherPriority_winsAndRespectsMaxCap() {
        Offer promo20 = new Offer();
        promo20.setId(4L);
        promo20.setTitle("Special Offer – Get 20% OFF!");
        promo20.setOfferCategory(OfferCategory.FESTIVAL);
        promo20.setDiscountType(DiscountType.PERCENTAGE);
        promo20.setDiscountValue(BigDecimal.valueOf(20));
        promo20.setMaxDiscountAmount(BigDecimal.valueOf(100));
        promo20.setMinOrderAmount(BigDecimal.valueOf(200));
        promo20.setFreeDelivery(false);
        promo20.setPriority(100);
        promo20.setActive(true);

        List<Offer> all = List.of(defaultOffers.get(0), defaultOffers.get(1), defaultOffers.get(2), promo20);
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(700), BigDecimal.valueOf(30), all, now
        );
        // 20% of 700 = 140, capped at 100; freeDelivery is false so deliveryCharge 30 applies
        assertEquals(new BigDecimal("100.00"), eval.discountAmount());
        assertEquals(new BigDecimal("0.00"), eval.freeDeliveryDiscount());
        assertEquals(new BigDecimal("630.00"), eval.finalPayableAmount());
        assertEquals(4L, eval.appliedOfferId());
    }

    @Test
    void expiredOrInactiveOffers_areNeverApplied() {
        Offer expired = new Offer();
        expired.setId(5L);
        expired.setTitle("Expired 30% OFF");
        expired.setDiscountType(DiscountType.PERCENTAGE);
        expired.setDiscountValue(BigDecimal.valueOf(30));
        expired.setMinOrderAmount(BigDecimal.ZERO);
        expired.setPriority(200);
        expired.setActive(true);
        expired.setExpiryDate(now.minus(1, ChronoUnit.HOURS));

        Offer inactive = new Offer();
        inactive.setId(6L);
        inactive.setTitle("Inactive 25% OFF");
        inactive.setDiscountType(DiscountType.PERCENTAGE);
        inactive.setDiscountValue(BigDecimal.valueOf(25));
        inactive.setMinOrderAmount(BigDecimal.ZERO);
        inactive.setPriority(200);
        inactive.setActive(false);

        List<Offer> all = List.of(defaultOffers.get(0), expired, inactive);
        OfferEvaluationDto eval = offerService.evaluateOffers(
                BigDecimal.valueOf(350), BigDecimal.valueOf(30), all, now
        );
        assertEquals(1L, eval.appliedOfferId());
        assertEquals(new BigDecimal("0.00"), eval.discountAmount());
        assertEquals(new BigDecimal("30.00"), eval.freeDeliveryDiscount());
    }
}
