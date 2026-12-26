package com.restaurant.features.auth;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ConflictException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.common.exception.UnauthorizedException;
import com.restaurant.features.deliveryboy.DeliveryBoy;
import com.restaurant.features.deliveryboy.DeliveryBoyRepository;
import com.restaurant.features.auth.dto.AuthDtos.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final DeliveryBoyRepository deliveryBoyRepository;
    private final EmailValidationService emailValidationService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            DeliveryBoyRepository deliveryBoyRepository,
            EmailValidationService emailValidationService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.deliveryBoyRepository = deliveryBoyRepository;
        this.emailValidationService = emailValidationService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse registerCustomer(CustomerRegisterRequest request) {
        String email = normalizeEmail(request.email());
        emailValidationService.assertValidDeliverableEmail(email);
        String mobile = normalizeMobile(request.mobileNumber());
        validateUniqueAccount(email, mobile);

        User customer = new User();
        customer.setFullName(request.fullName().trim());
        customer.setEmail(email);
        customer.setMobileNumber(mobile);
        customer.setPasswordHash(passwordEncoder.encode(request.password()));
        customer.setRole(Role.CUSTOMER); // Public signup is strictly locked to CUSTOMER

        User saved = userRepository.save(customer);
        return buildAuthResponse(saved);
    }

    @Transactional(readOnly = true)
    public AuthResponse loginCustomer(CustomerLoginRequest request) {
        User user = findByIdentifier(request.identifier())
                .orElseThrow(() -> new UnauthorizedException("Invalid email/mobile number or password."));

        if (user.getRole() != Role.CUSTOMER || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email/mobile number or password.");
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public void resetCustomerPassword(ForgotPasswordRequest request) {
        User user = findByIdentifier(request.identifier())
                .filter(u -> u.getRole() == Role.CUSTOMER)
                .orElseThrow(() -> new ResourceNotFoundException("No customer account found matching that email or mobile number."));

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public AdminStatusResponse getAdminRegistrationStatus() {
        return new AdminStatusResponse(userRepository.existsByRole(Role.ADMIN));
    }

    /**
     * Enforces one-time Admin creation at the database/service layer.
     */
    @Transactional
    public synchronized AuthResponse registerFirstAdmin(AdminRegisterRequest request) {
        if (userRepository.existsByRole(Role.ADMIN)) {
            throw new ConflictException("Admin registration has already been completed.");
        }

        String email = normalizeEmail(request.email());
        emailValidationService.assertValidDeliverableEmail(email);
        String mobile = normalizeMobile(request.mobileNumber());
        validateUniqueAccount(email, mobile);

        User admin = new User();
        admin.setFullName(request.fullName().trim());
        admin.setEmail(email);
        admin.setMobileNumber(mobile);
        admin.setPasswordHash(passwordEncoder.encode(request.password()));
        admin.setRole(Role.ADMIN);

        User saved = userRepository.save(admin);
        return buildAuthResponse(saved);
    }

    @Transactional(readOnly = true)
    public AuthResponse loginDeliveryBoy(CustomerLoginRequest request) {
        User user = findByIdentifier(request.identifier())
                .orElseThrow(() -> new UnauthorizedException("Invalid mobile/email or password."));

        if (user.getRole() != Role.DELIVERY_BOY || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid mobile/email or password.");
        }

        DeliveryBoy boy = deliveryBoyRepository.findByUserId(user.getId())
                .orElseThrow(() -> new UnauthorizedException("Delivery boy account not found."));
        if (!boy.isActive()) {
            throw new UnauthorizedException("Your delivery account is deactivated. Please contact the admin.");
        }

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse loginAdmin(AdminLoginRequest request) {
        String rawIdentifier = request.resolvedIdentifier();
        if (rawIdentifier.isEmpty()) {
            throw new BadRequestException("Admin mobile number or email is required.");
        }
        User user = findByIdentifier(rawIdentifier)
                .orElseThrow(() -> new UnauthorizedException("Invalid admin mobile number/email or password."));

        if (user.getRole() != Role.ADMIN || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid admin mobile number/email or password.");
        }

        return buildAuthResponse(user);
    }

    private void validateUniqueAccount(String email, String mobile) {
        if (mobile.length() < 10) {
            throw new BadRequestException("Please enter a valid 10-digit mobile number.");
        }
        if (userRepository.existsByEmailIgnoreCase(email) || userRepository.existsByMobileNumber(mobile)) {
            throw new ConflictException("An account with this email or mobile number already exists.");
        }
    }

    private Optional<User> findByIdentifier(String rawIdentifier) {
        String trimmed = rawIdentifier == null ? "" : rawIdentifier.trim();
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        if (trimmed.contains("@")) {
            return userRepository.findByEmailIgnoreCase(normalizeEmail(trimmed));
        }
        String normalizedMobile = normalizeMobile(trimmed);
        return normalizedMobile.length() >= 10
                ? userRepository.findByMobileNumber(normalizedMobile)
                : Optional.empty();
    }

    private AuthResponse buildAuthResponse(User user) {
        String token = jwtService.generateToken(user);
        boolean adminCompleted = userRepository.existsByRole(Role.ADMIN);
        return new AuthResponse(token, UserProfileDto.from(user), adminCompleted);
    }

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    private String normalizeMobile(String mobile) {
        if (mobile == null) {
            return "";
        }
        String digits = mobile.replaceAll("\\D", "");
        if (digits.length() > 10 && digits.startsWith("91")) {
            return digits.substring(digits.length() - 10);
        }
        return digits;
    }
}
