package com.restaurant.features.offers.dto;

import com.restaurant.features.offers.DiscountType;
import com.restaurant.features.offers.Offer;
import com.restaurant.features.offers.OfferCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class OfferDtos {

    private OfferDtos() {}

    public record OfferDto(
            Long id,
            String title,
            String description,
            OfferCategory offerCategory,
            DiscountType discountType,
            BigDecimal discountValue,
            BigDecimal minOrderAmount,
            BigDecimal maxDiscountAmount,
            boolean freeDelivery,
            Integer priority,
            boolean active,
            Instant startDate,
            Instant expiryDate,
            boolean systemDefault,
            boolean currentlyValid,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static OfferDto from(Offer offer, Instant now) {
            boolean withinStart = offer.getStartDate() == null || !now.isBefore(offer.getStartDate());
            boolean withinExpiry = offer.getExpiryDate() == null || !now.isAfter(offer.getExpiryDate());
            boolean validNow = offer.isActive() && withinStart && withinExpiry;

            return new OfferDto(
                    offer.getId(),
                    offer.getTitle(),
                    offer.getDescription(),
                    offer.getOfferCategory(),
                    offer.getDiscountType(),
                    offer.getDiscountValue(),
                    offer.getMinOrderAmount(),
                    offer.getMaxDiscountAmount(),
                    offer.isFreeDelivery(),
                    offer.getPriority(),
                    offer.isActive(),
                    offer.getStartDate(),
                    offer.getExpiryDate(),
                    offer.isSystemDefault(),
                    validNow,
                    offer.getCreatedAt(),
                    offer.getUpdatedAt()
            );
        }
    }

    public record SaveOfferRequest(
            @NotBlank(message = "Offer title is required.")
            @Size(max = 150, message = "Offer title must not exceed 150 characters.")
            String title,

            @Size(max = 400, message = "Description must not exceed 400 characters.")
            String description,

            @NotNull(message = "Offer category is required.")
            OfferCategory offerCategory,

            @NotNull(message = "Discount type is required.")
            DiscountType discountType,

            @NotNull(message = "Discount value is required.")
            @DecimalMin(value = "0.0", inclusive = true, message = "Discount value cannot be negative.")
            BigDecimal discountValue,

            @NotNull(message = "Minimum order amount is required.")
            @DecimalMin(value = "0.0", inclusive = true, message = "Minimum order amount cannot be negative.")
            BigDecimal minOrderAmount,

            @DecimalMin(value = "0.0", inclusive = true, message = "Maximum discount amount cannot be negative.")
            BigDecimal maxDiscountAmount,

            boolean freeDelivery,

            @NotNull(message = "Priority is required.")
            Integer priority,

            boolean active,

            Instant startDate,

            Instant expiryDate
    ) {}

    public record ActiveOffersResponse(
            BigDecimal baseDeliveryCharge,
            List<OfferDto> offers
    ) {}

    public record NextOfferHintDto(
            Long offerId,
            String title,
            BigDecimal minOrderAmount,
            BigDecimal amountNeeded
    ) {}

    public record OfferEvaluationDto(
            BigDecimal itemSubtotal,
            BigDecimal discountAmount,
            BigDecimal deliveryCharge,
            BigDecimal freeDeliveryDiscount,
            BigDecimal finalPayableAmount,
            Long appliedOfferId,
            String appliedOfferTitle,
            String appliedOfferDetails,
            OfferDto appliedOffer,
            NextOfferHintDto nextOfferHint
    ) {}

    public record UpdateDeliveryChargeRequest(
            @NotNull(message = "Delivery charge is required.")
            @DecimalMin(value = "0.0", inclusive = true, message = "Delivery charge cannot be negative.")
            BigDecimal deliveryCharge
    ) {}
}
