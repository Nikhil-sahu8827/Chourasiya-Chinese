package com.restaurant.features.auth;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.UnauthorizedException;
import com.restaurant.features.auth.dto.AuthDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // --- Customer Registration (Email OTP Verified) ---

    @PostMapping("/register/send-otp")
    public ResponseEntity<OtpSendResponse> sendCustomerRegistrationOtp(
            @Valid @RequestBody CustomerRegisterRequest request
    ) {
        return ResponseEntity.ok(authService.sendCustomerRegistrationOtp(request));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<AuthResponse> verifyCustomerRegistrationOtp(
            @Valid @RequestBody VerifyOtpRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.verifyCustomerRegistrationOtp(request));
    }

    @PostMapping("/register")
    public ResponseEntity<Void> registerCustomerDirectBlocked() {
        throw new BadRequestException("Email OTP verification is required to complete registration.");
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> loginCustomer(@Valid @RequestBody CustomerLoginRequest request) {
        return ResponseEntity.ok(authService.loginCustomer(request));
    }

    // --- Forgot Password (Email OTP Verified for Customer & Admin) ---

    @PostMapping("/forgot-password/send-otp")
    public ResponseEntity<OtpSendResponse> sendForgotPasswordOtp(
            @Valid @RequestBody ForgotPasswordSendOtpRequest request
    ) {
        return ResponseEntity.ok(authService.sendForgotPasswordOtp(request));
    }

    @PostMapping("/forgot-password/verify-otp")
    public ResponseEntity<ForgotPasswordVerifyResponse> verifyForgotPasswordOtp(
            @Valid @RequestBody ForgotPasswordVerifyOtpRequest request
    ) {
        return ResponseEntity.ok(authService.verifyForgotPasswordOtp(request));
    }

    @PostMapping("/forgot-password/reset")
    public ResponseEntity<Map<String, String>> resetPasswordWithOtp(
            @Valid @RequestBody ForgotPasswordResetRequest request
    ) {
        authService.resetPasswordWithOtp(request);
        return ResponseEntity.ok(Map.of("message", "Password reset successful. You can now log in with your new password."));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> resetPasswordDirectBlocked() {
        throw new BadRequestException("Email OTP verification is required before resetting your password.");
    }

    // --- Admin Registration (One-Time Setup + Email OTP Verified) ---

    @GetMapping("/admin/status")
    public ResponseEntity<AdminStatusResponse> getAdminStatus() {
        return ResponseEntity.ok(authService.getAdminRegistrationStatus());
    }

    @PostMapping("/admin/register/send-otp")
    public ResponseEntity<OtpSendResponse> sendAdminRegistrationOtp(
            @Valid @RequestBody AdminRegisterRequest request
    ) {
        return ResponseEntity.ok(authService.sendAdminRegistrationOtp(request));
    }

    @PostMapping("/admin/register/verify-otp")
    public ResponseEntity<AuthResponse> verifyAdminRegistrationOtp(
            @Valid @RequestBody VerifyOtpRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.verifyAdminRegistrationOtp(request));
    }

    @PostMapping("/admin/register")
    public ResponseEntity<Void> registerAdminDirectBlocked() {
        throw new BadRequestException("Email OTP verification is required to complete admin registration.");
    }

    @PostMapping("/admin/login")
    public ResponseEntity<AuthResponse> loginAdmin(@Valid @RequestBody AdminLoginRequest request) {
        return ResponseEntity.ok(authService.loginAdmin(request));
    }

    // --- Resend OTP ---

    @PostMapping("/otp/resend")
    public ResponseEntity<OtpSendResponse> resendOtp(@Valid @RequestBody ResendOtpRequest request) {
        return ResponseEntity.ok(authService.resendOtp(request));
    }

    // --- Delivery Boy & Session ---

    @PostMapping("/delivery-boy/login")
    public ResponseEntity<AuthResponse> loginDeliveryBoy(@Valid @RequestBody CustomerLoginRequest request) {
        return ResponseEntity.ok(authService.loginDeliveryBoy(request));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileDto> currentUser(@AuthenticationPrincipal User user) {
        if (user == null) {
            throw new UnauthorizedException("Authentication required.");
        }
        return ResponseEntity.ok(UserProfileDto.from(user));
    }
}
