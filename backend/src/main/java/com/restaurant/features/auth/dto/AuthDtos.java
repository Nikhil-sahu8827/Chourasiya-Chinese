package com.restaurant.features.auth.dto;

import com.restaurant.features.auth.Role;
import com.restaurant.features.auth.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class AuthDtos {

    private AuthDtos() {}

    public record CustomerRegisterRequest(
            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
            String fullName,

            @NotBlank(message = "Email address is required.")
            @Email(message = "Please enter a valid email address.")
            String email,

            @NotBlank(message = "Mobile number is required.")
            String mobileNumber,

            @NotBlank(message = "Password is required.")
            @Size(min = 6, max = 100, message = "Password must be at least 6 characters long.")
            String password
    ) {}

    public record CustomerLoginRequest(
            @NotBlank(message = "Email or mobile number is required.")
            String identifier,

            @NotBlank(message = "Password is required.")
            String password
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email or mobile number is required.")
            String identifier,

            @NotBlank(message = "New password is required.")
            @Size(min = 6, max = 100, message = "New password must be at least 6 characters long.")
            String newPassword
    ) {}

    public record AdminRegisterRequest(
            @NotBlank(message = "Admin name is required.")
            @Size(min = 2, max = 120, message = "Admin name must be between 2 and 120 characters.")
            String fullName,

            @NotBlank(message = "Admin email is required.")
            @Email(message = "Please enter a valid email address.")
            String email,

            @NotBlank(message = "Mobile number is required.")
            String mobileNumber,

            @NotBlank(message = "Password is required.")
            @Size(min = 6, max = 100, message = "Password must be at least 6 characters long.")
            String password
    ) {}

    public record AdminLoginRequest(
            String identifier,
            String email,

            @NotBlank(message = "Password is required.")
            String password
    ) {
        public String resolvedIdentifier() {
            if (identifier != null && !identifier.isBlank()) {
                return identifier.trim();
            }
            return email == null ? "" : email.trim();
        }
    }

    public record UserProfileDto(
            Long id,
            String fullName,
            String email,
            String mobileNumber,
            Role role,
            Instant createdAt
    ) {
        public static UserProfileDto from(User user) {
            return new UserProfileDto(
                    user.getId(),
                    user.getFullName(),
                    user.getEmail(),
                    user.getMobileNumber(),
                    user.getRole(),
                    user.getCreatedAt()
            );
        }
    }

    public record AuthResponse(
            String token,
            UserProfileDto user,
            boolean adminRegistrationCompleted
    ) {}

    public record AdminStatusResponse(
            boolean adminRegistrationCompleted
    ) {}
}
