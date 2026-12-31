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

    private static final String GENERIC_FORGOT_PASSWORD_MSG =
            "If an account exists for this email address, a 6-digit verification code has been sent.";

    private final UserRepository userRepository;
    private final DeliveryBoyRepository deliveryBoyRepository;
    private final EmailValidationService emailValidationService;
    private final OtpService otpService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            DeliveryBoyRepository deliveryBoyRepository,
            EmailValidationService emailValidationService,
            OtpService otpService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.deliveryBoyRepository = deliveryBoyRepository;
        this.emailValidationService = emailValidationService;
        this.otpService = otpService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public OtpSendResponse sendCustomerRegistrationOtp(CustomerRegisterRequest request) {
        String email = normalizeEmail(request.email());
        emailValidationService.assertValidDeliverableEmail(email);
        String mobile = normalizeMobile(request.mobileNumber());
        validateUniqueAccount(email, mobile);

        String fullName = request.fullName().trim();
        String encodedPassword = passwordEncoder.encode(request.password());

        OtpService.OtpDispatchResult result = otpService.generateAndSendOtp(
                email,
                fullName,
                OtpPurpose.CUSTOMER_REGISTER,
                fullName,
                mobile,
                encodedPassword
        );

        return new OtpSendResponse(
                "A 6-digit verification code has been sent to " + email + ".",
                email,
                result.resendCooldownSeconds(),
                result.expiresInSeconds()
        );
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public AuthResponse verifyCustomerRegistrationOtp(VerifyOtpRequest request) {
        String email = normalizeEmail(request.email());
        EmailOtp verifiedOtp = otpService.verifyAndConsumeOtp(email, OtpPurpose.CUSTOMER_REGISTER, request.otp());

        if (verifiedOtp.getPendingFullName() == null || verifiedOtp.getPendingMobileNumber() == null
                || verifiedOtp.getPendingPasswordHash() == null) {
            throw new BadRequestException("Pending registration details are missing. Please register again.");
        }

        validateUniqueAccount(email, verifiedOtp.getPendingMobileNumber());

        User customer = new User();
        customer.setFullName(verifiedOtp.getPendingFullName());
        customer.setEmail(email);
        customer.setMobileNumber(verifiedOtp.getPendingMobileNumber());
        customer.setPasswordHash(verifiedOtp.getPendingPasswordHash());
        customer.setRole(Role.CUSTOMER);
        customer.setEmailVerified(true);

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

        if (!user.isEmailVerified()) {
            throw new UnauthorizedException("Your email address is not verified. Please complete email verification first.");
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public OtpSendResponse sendForgotPasswordOtp(ForgotPasswordSendOtpRequest request) {
        String email = normalizeEmail(request.email());
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email)
                .filter(u -> u.getRole() == Role.CUSTOMER || u.getRole() == Role.ADMIN);

        if (userOpt.isPresent()) {
            User user = userOpt.get();
            OtpService.OtpDispatchResult result = otpService.generateAndSendOtp(
                    email,
                    user.getFullName(),
                    OtpPurpose.FORGOT_PASSWORD,
                    null,
                    null,
                    null
            );
            return new OtpSendResponse(
                    GENERIC_FORGOT_PASSWORD_MSG,
                    email,
                    result.resendCooldownSeconds(),
                    result.expiresInSeconds()
            );
        }

        return new OtpSendResponse(
                GENERIC_FORGOT_PASSWORD_MSG,
                email,
                otpService.getResendCooldownSeconds(),
                otpService.getExpirationSeconds()
        );
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public ForgotPasswordVerifyResponse verifyForgotPasswordOtp(ForgotPasswordVerifyOtpRequest request) {
        String email = normalizeEmail(request.email());
        String resetToken = otpService.verifyForgotPasswordOtp(email, request.otp());
        return new ForgotPasswordVerifyResponse(
                "OTP verified successfully. Please enter your new password.",
                resetToken
        );
    }

    @Transactional
    public void resetPasswordWithOtp(ForgotPasswordResetRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new BadRequestException("New password and confirm password do not match.");
        }

        String email = normalizeEmail(request.email());
        otpService.consumeResetToken(email, request.resetToken());

        User user = userRepository.findByEmailIgnoreCase(email)
                .filter(u -> u.getRole() == Role.CUSTOMER || u.getRole() == Role.ADMIN)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found."));

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setEmailVerified(true);
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public AdminStatusResponse getAdminRegistrationStatus() {
        return new AdminStatusResponse(userRepository.existsByRole(Role.ADMIN));
    }

    @Transactional
    public OtpSendResponse sendAdminRegistrationOtp(AdminRegisterRequest request) {
        if (userRepository.existsByRole(Role.ADMIN)) {
            throw new ConflictException("Admin registration has already been completed.");
        }

        String email = normalizeEmail(request.email());
        emailValidationService.assertValidDeliverableEmail(email);
        String mobile = normalizeMobile(request.mobileNumber());
        validateUniqueAccount(email, mobile);

        String fullName = request.fullName().trim();
        String encodedPassword = passwordEncoder.encode(request.password());

        OtpService.OtpDispatchResult result = otpService.generateAndSendOtp(
                email,
                fullName,
                OtpPurpose.ADMIN_REGISTER,
                fullName,
                mobile,
                encodedPassword
        );

        return new OtpSendResponse(
                "A 6-digit admin verification code has been sent to " + email + ".",
                email,
                result.resendCooldownSeconds(),
                result.expiresInSeconds()
        );
    }

    /**
     * Enforces one-time Admin creation at the database/service layer after OTP verification.
     */
    @Transactional(noRollbackFor = BadRequestException.class)
    public synchronized AuthResponse verifyAdminRegistrationOtp(VerifyOtpRequest request) {
        if (userRepository.existsByRole(Role.ADMIN)) {
            throw new ConflictException("Admin registration has already been completed.");
        }

        String email = normalizeEmail(request.email());
        EmailOtp verifiedOtp = otpService.verifyAndConsumeOtp(email, OtpPurpose.ADMIN_REGISTER, request.otp());

        if (verifiedOtp.getPendingFullName() == null || verifiedOtp.getPendingMobileNumber() == null
                || verifiedOtp.getPendingPasswordHash() == null) {
            throw new BadRequestException("Pending admin registration details are missing. Please submit the form again.");
        }

        validateUniqueAccount(email, verifiedOtp.getPendingMobileNumber());

        User admin = new User();
        admin.setFullName(verifiedOtp.getPendingFullName());
        admin.setEmail(email);
        admin.setMobileNumber(verifiedOtp.getPendingMobileNumber());
        admin.setPasswordHash(verifiedOtp.getPendingPasswordHash());
        admin.setRole(Role.ADMIN);
        admin.setEmailVerified(true);

        User saved = userRepository.save(admin);
        return buildAuthResponse(saved);
    }

    @Transactional
    public OtpSendResponse resendOtp(ResendOtpRequest request) {
        String email = normalizeEmail(request.email());

        return switch (request.purpose()) {
            case CUSTOMER_REGISTER -> {
                EmailOtp latest = otpService.findLatestOtp(email, OtpPurpose.CUSTOMER_REGISTER)
                        .orElseThrow(() -> new BadRequestException("No pending registration found for this email. Please submit the registration form first."));
                validateUniqueAccount(email, latest.getPendingMobileNumber());
                OtpService.OtpDispatchResult result = otpService.generateAndSendOtp(
                        email,
                        latest.getPendingFullName(),
                        OtpPurpose.CUSTOMER_REGISTER,
                        latest.getPendingFullName(),
                        latest.getPendingMobileNumber(),
                        latest.getPendingPasswordHash()
                );
                yield new OtpSendResponse(
                        "A new 6-digit verification code has been sent to " + email + ".",
                        email,
                        result.resendCooldownSeconds(),
                        result.expiresInSeconds()
                );
            }
            case ADMIN_REGISTER -> {
                if (userRepository.existsByRole(Role.ADMIN)) {
                    throw new ConflictException("Admin registration has already been completed.");
                }
                EmailOtp latest = otpService.findLatestOtp(email, OtpPurpose.ADMIN_REGISTER)
                        .orElseThrow(() -> new BadRequestException("No pending admin registration found for this email. Please submit the registration form first."));
                validateUniqueAccount(email, latest.getPendingMobileNumber());
                OtpService.OtpDispatchResult result = otpService.generateAndSendOtp(
                        email,
                        latest.getPendingFullName(),
                        OtpPurpose.ADMIN_REGISTER,
                        latest.getPendingFullName(),
                        latest.getPendingMobileNumber(),
                        latest.getPendingPasswordHash()
                );
                yield new OtpSendResponse(
                        "A new 6-digit admin verification code has been sent to " + email + ".",
                        email,
                        result.resendCooldownSeconds(),
                        result.expiresInSeconds()
                );
            }
            case FORGOT_PASSWORD -> sendForgotPasswordOtp(new ForgotPasswordSendOtpRequest(email));
        };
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

        if (!user.isEmailVerified()) {
            throw new UnauthorizedException("Admin email is not verified. Please complete email verification first.");
        }

        return buildAuthResponse(user);
    }

    private void validateUniqueAccount(String email, String mobile) {
        if (mobile == null || mobile.length() < 10) {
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
