package com.restaurant.features.auth;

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

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> registerCustomer(@Valid @RequestBody CustomerRegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerCustomer(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> loginCustomer(@Valid @RequestBody CustomerLoginRequest request) {
        return ResponseEntity.ok(authService.loginCustomer(request));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, String>> resetCustomerPassword(
            @Valid @RequestBody ForgotPasswordRequest request
    ) {
        authService.resetCustomerPassword(request);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully. You can now log in."));
    }

    @GetMapping("/admin/status")
    public ResponseEntity<AdminStatusResponse> getAdminStatus() {
        return ResponseEntity.ok(authService.getAdminRegistrationStatus());
    }

    @PostMapping("/admin/register")
    public ResponseEntity<AuthResponse> registerFirstAdmin(@Valid @RequestBody AdminRegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerFirstAdmin(request));
    }

    @PostMapping("/admin/login")
    public ResponseEntity<AuthResponse> loginAdmin(@Valid @RequestBody AdminLoginRequest request) {
        return ResponseEntity.ok(authService.loginAdmin(request));
    }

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
