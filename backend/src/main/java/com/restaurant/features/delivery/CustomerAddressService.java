package com.restaurant.features.delivery;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.common.exception.UnauthorizedException;
import com.restaurant.features.auth.User;
import com.restaurant.features.delivery.dto.DeliveryDtos.AddressRequest;
import com.restaurant.features.delivery.dto.DeliveryDtos.CustomerAddressDto;
import com.restaurant.features.delivery.dto.DeliveryDtos.DeliveryEligibilityResponse;
import com.restaurant.features.restaurant.RestaurantService;
import com.restaurant.features.restaurant.RestaurantSetting;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CustomerAddressService {

    private final CustomerAddressRepository addressRepository;
    private final RestaurantService restaurantService;
    private final DeliveryEligibilityService deliveryEligibilityService;

    public CustomerAddressService(
            CustomerAddressRepository addressRepository,
            RestaurantService restaurantService,
            DeliveryEligibilityService deliveryEligibilityService
    ) {
        this.addressRepository = addressRepository;
        this.restaurantService = restaurantService;
        this.deliveryEligibilityService = deliveryEligibilityService;
    }

    @Transactional
    public List<CustomerAddressDto> getUserAddresses(User user) {
        Long userId = requireUserId(user);
        RestaurantSetting setting = restaurantService.getOrCreateSetting();
        return addressRepository.findByUserIdOrderByIsDefaultDescUpdatedAtDesc(userId).stream()
                .map(addr -> toDto(addr, setting))
                .toList();
    }

    @Transactional
    public CustomerAddressDto createAddress(User user, AddressRequest req) {
        Long userId = requireUserId(user);
        validateCoordinates(req.latitude(), req.longitude());

        if (req.isDefault()) {
            clearDefaults(userId);
        }

        CustomerAddress addr = new CustomerAddress();
        addr.setUserId(userId);
        addr.setLabel(req.label().trim());
        addr.setAddressLine(req.addressLine().trim());
        addr.setLandmark(req.landmark() != null && !req.landmark().isBlank() ? req.landmark().trim() : null);
        addr.setLatitude(req.latitude());
        addr.setLongitude(req.longitude());
        addr.setDefault(req.isDefault());

        CustomerAddress saved = addressRepository.save(addr);
        return toDto(saved, restaurantService.getOrCreateSetting());
    }

    @Transactional
    public CustomerAddressDto updateAddress(User user, Long addressId, AddressRequest req) {
        Long userId = requireUserId(user);
        validateCoordinates(req.latitude(), req.longitude());

        CustomerAddress addr = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Saved address not found."));

        if (req.isDefault()) {
            clearDefaults(userId);
        }

        addr.setLabel(req.label().trim());
        addr.setAddressLine(req.addressLine().trim());
        addr.setLandmark(req.landmark() != null && !req.landmark().isBlank() ? req.landmark().trim() : null);
        addr.setLatitude(req.latitude());
        addr.setLongitude(req.longitude());
        addr.setDefault(req.isDefault());

        CustomerAddress saved = addressRepository.save(addr);
        return toDto(saved, restaurantService.getOrCreateSetting());
    }

    @Transactional
    public void deleteAddress(User user, Long addressId) {
        Long userId = requireUserId(user);
        CustomerAddress addr = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Saved address not found."));
        addressRepository.delete(addr);
    }

    @Transactional(readOnly = true)
    public CustomerAddress requireOwnedAddress(User user, Long addressId) {
        Long userId = requireUserId(user);
        return addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Selected delivery address not found."));
    }

    private void clearDefaults(Long userId) {
        List<CustomerAddress> existing = addressRepository.findByUserIdOrderByIsDefaultDescUpdatedAtDesc(userId);
        for (CustomerAddress addr : existing) {
            if (addr.isDefault()) {
                addr.setDefault(false);
                addressRepository.save(addr);
            }
        }
    }

    private void validateCoordinates(Double lat, Double lng) {
        if (!DeliveryDistanceCalculator.isValidCoordinate(lat, lng)) {
            throw new BadRequestException(DeliveryEligibilityService.INVALID_COORDINATES_MESSAGE);
        }
    }

    private Long requireUserId(User user) {
        if (user == null || user.getId() == null) {
            throw new UnauthorizedException("Please log in to manage saved delivery addresses.");
        }
        return user.getId();
    }

    private CustomerAddressDto toDto(CustomerAddress addr, RestaurantSetting setting) {
        DeliveryEligibilityResponse eligibility =
                deliveryEligibilityService.evaluateAgainstSetting(setting, addr.getLatitude(), addr.getLongitude());
        return new CustomerAddressDto(
                addr.getId(),
                addr.getLabel(),
                addr.getAddressLine(),
                addr.getLandmark(),
                addr.getLatitude(),
                addr.getLongitude(),
                addr.isDefault(),
                eligibility.deliveryAvailable(),
                eligibility.distanceKm(),
                eligibility.maximumDeliveryRadiusKm(),
                eligibility.message(),
                addr.getUpdatedAt()
        );
    }
}
