package com.restaurant.features.offers;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.features.offers.dto.OfferDtos.*;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSetting;
import com.restaurant.features.restaurant.RestaurantSettingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
public class OfferService {

    public static final BigDecimal DEFAULT_DELIVERY_CHARGE = BigDecimal.valueOf(30).setScale(2, RoundingMode.HALF_UP);

    private final OfferRepository offerRepository;
    private final RestaurantService restaurantService;
    private final RestaurantSettingRepository settingRepository;

    public OfferService(
            OfferRepository offerRepository,
            RestaurantService restaurantService,
            RestaurantSettingRepository settingRepository
    ) {
        this.offerRepository = offerRepository;
        this.restaurantService = restaurantService;
        this.settingRepository = settingRepository;
    }

    @Transactional
    public void seedDefaultOffersIfEmpty() {
        if (offerRepository.count() > 0) {
            return;
        }

        Offer tier300 = new Offer();
        tier300.setTitle("Order ₹300 or more – Free Delivery");
        tier300.setDescription("Enjoy free home delivery on orders of ₹300 and above.");
        tier300.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        tier300.setDiscountType(DiscountType.NONE);
        tier300.setDiscountValue(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        tier300.setMinOrderAmount(BigDecimal.valueOf(300).setScale(2, RoundingMode.HALF_UP));
        tier300.setFreeDelivery(true);
        tier300.setPriority(10);
        tier300.setActive(true);
        tier300.setSystemDefault(true);

        Offer tier400 = new Offer();
        tier400.setTitle("Order ₹400 or more – ₹10 OFF + Free Delivery");
        tier400.setDescription("Get flat ₹10 OFF plus free home delivery on orders of ₹400 and above.");
        tier400.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        tier400.setDiscountType(DiscountType.FLAT);
        tier400.setDiscountValue(BigDecimal.valueOf(10).setScale(2, RoundingMode.HALF_UP));
        tier400.setMinOrderAmount(BigDecimal.valueOf(400).setScale(2, RoundingMode.HALF_UP));
        tier400.setFreeDelivery(true);
        tier400.setPriority(20);
        tier400.setActive(true);
        tier400.setSystemDefault(true);

        Offer tier500 = new Offer();
        tier500.setTitle("Order ₹500 or more – ₹20 OFF + Free Delivery");
        tier500.setDescription("Get flat ₹20 OFF plus free home delivery on orders of ₹500 and above.");
        tier500.setOfferCategory(OfferCategory.AUTOMATIC_THRESHOLD);
        tier500.setDiscountType(DiscountType.FLAT);
        tier500.setDiscountValue(BigDecimal.valueOf(20).setScale(2, RoundingMode.HALF_UP));
        tier500.setMinOrderAmount(BigDecimal.valueOf(500).setScale(2, RoundingMode.HALF_UP));
        tier500.setFreeDelivery(true);
        tier500.setPriority(30);
        tier500.setActive(true);
        tier500.setSystemDefault(true);

        offerRepository.saveAll(List.of(tier300, tier400, tier500));
    }

    @Transactional(readOnly = true)
    public List<OfferDto> getAllOffersForAdmin() {
        Instant now = Instant.now();
        return offerRepository.findAllByOrderByPriorityDescMinOrderAmountAscIdAsc().stream()
                .map(o -> OfferDto.from(o, now))
                .toList();
    }

    @Transactional(readOnly = true)
    public ActiveOffersResponse getActiveOffersForCustomers() {
        Instant now = Instant.now();
        BigDecimal baseDeliveryCharge = resolveBaseDeliveryCharge();
        List<OfferDto> validOffers = offerRepository.findByActiveTrueOrderByPriorityDescMinOrderAmountAscIdAsc()
                .stream()
                .filter(o -> isWithinValidityWindow(o, now))
                .map(o -> OfferDto.from(o, now))
                .toList();
        return new ActiveOffersResponse(baseDeliveryCharge, validOffers);
    }

    @Transactional
    public OfferDto createOffer(SaveOfferRequest req) {
        validateOfferRequest(req);
        Offer offer = new Offer();
        applyRequest(offer, req);
        Offer saved = offerRepository.save(offer);
        return OfferDto.from(saved, Instant.now());
    }

    @Transactional
    public OfferDto updateOffer(Long id, SaveOfferRequest req) {
        validateOfferRequest(req);
        Offer offer = offerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offer not found."));
        applyRequest(offer, req);
        Offer saved = offerRepository.save(offer);
        return OfferDto.from(saved, Instant.now());
    }

    @Transactional
    public OfferDto toggleOfferStatus(Long id, Boolean active) {
        Offer offer = offerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offer not found."));
        offer.setActive(active != null ? active : !offer.isActive());
        Offer saved = offerRepository.save(offer);
        return OfferDto.from(saved, Instant.now());
    }

    @Transactional
    public void deleteOffer(Long id) {
        Offer offer = offerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offer not found."));
        offerRepository.delete(offer);
    }

    @Transactional
    public BigDecimal updateBaseDeliveryCharge(BigDecimal newCharge) {
        if (newCharge == null || newCharge.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Delivery charge cannot be negative.");
        }
        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        BigDecimal normalized = newCharge.setScale(2, RoundingMode.HALF_UP);
        setting.setDeliveryCharge(normalized);
        settingRepository.save(setting);
        return normalized;
    }

    @Transactional(readOnly = true)
    public OfferEvaluationDto evaluateBestOffer(BigDecimal rawItemSubtotal) {
        BigDecimal baseDeliveryCharge = resolveBaseDeliveryCharge();
        List<Offer> activeOffers = offerRepository.findByActiveTrueOrderByPriorityDescMinOrderAmountAscIdAsc();
        return evaluateOffers(rawItemSubtotal, baseDeliveryCharge, activeOffers, Instant.now());
    }

    /**
     * Pure deterministic evaluation of eligible offers for a given subtotal, delivery charge, and timestamp.
     * Rules:
     * - Only active offers within [startDate, expiryDate] and minOrderAmount <= itemSubtotal are eligible.
     * - Never combines multiple automatic offers or percentage + flat discounts.
     * - Picks the single winning offer by highest priority first, then highest total savings (discount + free delivery).
     */
    public OfferEvaluationDto evaluateOffers(
            BigDecimal rawItemSubtotal,
            BigDecimal rawBaseDeliveryCharge,
            List<Offer> candidateOffers,
            Instant now
    ) {
        BigDecimal itemSubtotal = (rawItemSubtotal != null ? rawItemSubtotal : BigDecimal.ZERO)
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal baseDeliveryCharge = (rawBaseDeliveryCharge != null ? rawBaseDeliveryCharge : DEFAULT_DELIVERY_CHARGE)
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        if (itemSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            return new OfferEvaluationDto(
                    itemSubtotal,
                    BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                    BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                    BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                    BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                    null,
                    null,
                    null,
                    null,
                    findNextOfferHint(itemSubtotal, candidateOffers, now)
            );
        }

        List<Offer> validOffers = candidateOffers.stream()
                .filter(Offer::isActive)
                .filter(o -> isWithinValidityWindow(o, now))
                .toList();

        record ScoredOffer(Offer offer, BigDecimal discount, BigDecimal freeDeliverySaving, BigDecimal totalBenefit) {}

        ScoredOffer best = validOffers.stream()
                .filter(o -> itemSubtotal.compareTo(o.getMinOrderAmount() != null ? o.getMinOrderAmount() : BigDecimal.ZERO) >= 0)
                .map(o -> {
                    BigDecimal discount = computeDiscountAmount(o, itemSubtotal);
                    BigDecimal freeDel = o.isFreeDelivery() ? baseDeliveryCharge : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                    BigDecimal benefit = discount.add(freeDel);
                    return new ScoredOffer(o, discount, freeDel, benefit);
                })
                .max(Comparator
                        .comparingInt((ScoredOffer s) -> s.offer().getPriority() != null ? s.offer().getPriority() : 0)
                        .thenComparing(ScoredOffer::totalBenefit)
                        .thenComparing(ScoredOffer::discount)
                        .thenComparing(s -> s.offer().getMinOrderAmount() != null ? s.offer().getMinOrderAmount() : BigDecimal.ZERO)
                )
                .orElse(null);

        BigDecimal discountAmount = best != null ? best.discount() : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal freeDeliveryDiscount = best != null ? best.freeDeliverySaving() : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal finalPayable = itemSubtotal
                .subtract(discountAmount)
                .add(baseDeliveryCharge)
                .subtract(freeDeliveryDiscount)
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        OfferDto appliedDto = best != null ? OfferDto.from(best.offer(), now) : null;
        String appliedTitle = best != null ? best.offer().getTitle() : null;
        String appliedDetails = best != null ? formatAppliedOfferDetails(best.offer(), discountAmount, freeDeliveryDiscount) : null;

        return new OfferEvaluationDto(
                itemSubtotal,
                discountAmount,
                baseDeliveryCharge,
                freeDeliveryDiscount,
                finalPayable,
                best != null ? best.offer().getId() : null,
                appliedTitle,
                appliedDetails,
                appliedDto,
                findNextOfferHint(itemSubtotal, validOffers, now)
        );
    }

    private NextOfferHintDto findNextOfferHint(BigDecimal itemSubtotal, List<Offer> validOffers, Instant now) {
        return validOffers.stream()
                .filter(Offer::isActive)
                .filter(o -> isWithinValidityWindow(o, now))
                .filter(o -> o.getMinOrderAmount() != null && o.getMinOrderAmount().compareTo(itemSubtotal) > 0)
                .min(Comparator.comparing(Offer::getMinOrderAmount))
                .map(o -> new NextOfferHintDto(
                        o.getId(),
                        o.getTitle(),
                        o.getMinOrderAmount(),
                        o.getMinOrderAmount().subtract(itemSubtotal).setScale(2, RoundingMode.HALF_UP)
                ))
                .orElse(null);
    }

    private BigDecimal computeDiscountAmount(Offer offer, BigDecimal itemSubtotal) {
        DiscountType type = offer.getDiscountType() != null ? offer.getDiscountType() : DiscountType.NONE;
        BigDecimal val = offer.getDiscountValue() != null ? offer.getDiscountValue() : BigDecimal.ZERO;

        BigDecimal rawDiscount = switch (type) {
            case NONE -> BigDecimal.ZERO;
            case FLAT -> val;
            case PERCENTAGE -> {
                BigDecimal pctDiscount = itemSubtotal.multiply(val)
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                if (offer.getMaxDiscountAmount() != null && offer.getMaxDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
                    yield pctDiscount.min(offer.getMaxDiscountAmount());
                }
                yield pctDiscount;
            }
        };

        return rawDiscount.max(BigDecimal.ZERO).min(itemSubtotal).setScale(2, RoundingMode.HALF_UP);
    }

    private String formatAppliedOfferDetails(Offer offer, BigDecimal discountAmount, BigDecimal freeDeliveryDiscount) {
        StringBuilder sb = new StringBuilder();
        if (offer.getDiscountType() == DiscountType.PERCENTAGE && discountAmount.compareTo(BigDecimal.ZERO) > 0) {
            sb.append(offer.getDiscountValue().stripTrailingZeros().toPlainString()).append("% OFF");
            if (offer.getMaxDiscountAmount() != null && offer.getMaxDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
                sb.append(" (up to ₹").append(offer.getMaxDiscountAmount().stripTrailingZeros().toPlainString()).append(")");
            }
        } else if (offer.getDiscountType() == DiscountType.FLAT && discountAmount.compareTo(BigDecimal.ZERO) > 0) {
            sb.append("₹").append(discountAmount.stripTrailingZeros().toPlainString()).append(" OFF");
        }
        if (offer.isFreeDelivery() && freeDeliveryDiscount.compareTo(BigDecimal.ZERO) >= 0) {
            if (!sb.isEmpty()) {
                sb.append(" + ");
            }
            sb.append("Free Delivery");
        }
        return sb.isEmpty() ? offer.getTitle() : sb.toString();
    }

    private boolean isWithinValidityWindow(Offer offer, Instant now) {
        boolean afterStart = offer.getStartDate() == null || !now.isBefore(offer.getStartDate());
        boolean beforeExpiry = offer.getExpiryDate() == null || !now.isAfter(offer.getExpiryDate());
        return afterStart && beforeExpiry;
    }

    private BigDecimal resolveBaseDeliveryCharge() {
        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        return setting.getDeliveryCharge() != null ? setting.getDeliveryCharge() : DEFAULT_DELIVERY_CHARGE;
    }

    private void validateOfferRequest(SaveOfferRequest req) {
        if (req.discountType() == DiscountType.PERCENTAGE) {
            if (req.discountValue().compareTo(BigDecimal.ZERO) <= 0
                    || req.discountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
                throw new BadRequestException("Percentage discount must be between 1% and 100%.");
            }
        }
        if (req.discountType() == DiscountType.FLAT && req.discountValue().compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Flat discount amount cannot be negative.");
        }
        if (req.startDate() != null && req.expiryDate() != null && req.expiryDate().isBefore(req.startDate())) {
            throw new BadRequestException("Offer expiry date must be after start date.");
        }
    }

    private void applyRequest(Offer offer, SaveOfferRequest req) {
        offer.setTitle(req.title().trim());
        offer.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        offer.setOfferCategory(req.offerCategory());
        offer.setDiscountType(req.discountType());
        offer.setDiscountValue(
                req.discountType() == DiscountType.NONE
                        ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                        : req.discountValue().setScale(2, RoundingMode.HALF_UP)
        );
        offer.setMinOrderAmount(req.minOrderAmount().setScale(2, RoundingMode.HALF_UP));
        offer.setMaxDiscountAmount(
                req.maxDiscountAmount() != null && req.maxDiscountAmount().compareTo(BigDecimal.ZERO) > 0
                        ? req.maxDiscountAmount().setScale(2, RoundingMode.HALF_UP)
                        : null
        );
        offer.setFreeDelivery(req.freeDelivery());
        offer.setPriority(req.priority());
        offer.setActive(req.active());
        offer.setStartDate(req.startDate());
        offer.setExpiryDate(req.expiryDate());
    }
}
