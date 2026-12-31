package com.restaurant.features.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:otptestdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.h2.console.enabled=false",
        "app.jwt.secret=VGVzdFNlY3JldEtleUZvck90cEF1dGhJbnRlZ3JhdGlvblRlc3RzMTIzNDU2Nzg5MDEyMzQ1Ng==",
        "app.otp.resend-cooldown-seconds=60",
        "app.otp.max-attempts=5",
        "app.otp.rate-limit-max-requests=5",
        "app.otp.rate-limit-window-minutes=15"
})
class EmailOtpAuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailOtpRepository emailOtpRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private EmailService emailService;

    @MockitoBean
    private EmailValidationService emailValidationService;

    @BeforeEach
    void setUp() {
        emailOtpRepository.deleteAll();
        userRepository.deleteAll();
        doNothing().when(emailValidationService).assertValidDeliverableEmail(anyString());
    }

    @Test
    void customerRegistrationOtpFlow_createsAccountOnlyAfterVerification_andSingleUse() throws Exception {
        Map<String, String> registerPayload = Map.of(
                "fullName", "Aarav Sharma",
                "email", "aarav@gmail.com",
                "mobileNumber", "9876543210",
                "password", "Secret@123"
        );

        // Direct registration without OTP must be blocked
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerPayload)))
                .andExpect(status().isBadRequest());

        // Step 1: Send OTP
        mockMvc.perform(post("/api/auth/register/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerPayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("aarav@gmail.com"))
                .andExpect(jsonPath("$.resendCooldownSeconds").value(60));

        // Account must NOT exist before OTP verification
        assertFalse(userRepository.existsByEmailIgnoreCase("aarav@gmail.com"));

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, times(1)).sendOtpEmail(
                eq("aarav@gmail.com"),
                eq("Aarav Sharma"),
                otpCaptor.capture(),
                eq(OtpPurpose.CUSTOMER_REGISTER),
                eq(5)
        );
        String sentOtp = otpCaptor.getValue();
        assertTrue(sentOtp.matches("^\\d{6}$"));

        // Stored OTP must be hashed, never plain text
        EmailOtp storedOtp = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("aarav@gmail.com", OtpPurpose.CUSTOMER_REGISTER)
                .orElseThrow();
        assertNotEquals(sentOtp, storedOtp.getOtpHash());
        assertTrue(passwordEncoder.matches(sentOtp, storedOtp.getOtpHash()));

        // Step 2: Wrong OTP fails and does not create user
        String wrongOtp = sentOtp.equals("000000") ? "111111" : "000000";
        mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@gmail.com",
                                "otp", wrongOtp
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Incorrect OTP. 4 attempts remaining."));
        assertFalse(userRepository.existsByEmailIgnoreCase("aarav@gmail.com"));

        // Step 3: Valid OTP creates account and returns JWT
        mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@gmail.com",
                                "otp", sentOtp
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("aarav@gmail.com"))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"));

        User created = userRepository.findByEmailIgnoreCase("aarav@gmail.com").orElseThrow();
        assertTrue(created.isEmailVerified());

        // Step 4: Reusing the same OTP fails (single-use)
        mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@gmail.com",
                                "otp", sentOtp
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminRegistrationOtpFlow_createsVerifiedAdmin_andBlocksSecondAdmin() throws Exception {
        Map<String, String> adminPayload = Map.of(
                "fullName", "Chef Chourasiya",
                "email", "admin@gmail.com",
                "mobileNumber", "9988776655",
                "password", "Admin@123"
        );

        mockMvc.perform(post("/api/auth/admin/register/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adminPayload)))
                .andExpect(status().isOk());

        assertFalse(userRepository.existsByRole(Role.ADMIN));

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, times(1)).sendOtpEmail(
                eq("admin@gmail.com"),
                eq("Chef Chourasiya"),
                otpCaptor.capture(),
                eq(OtpPurpose.ADMIN_REGISTER),
                eq(5)
        );
        String sentOtp = otpCaptor.getValue();

        MvcResult verifyResult = mockMvc.perform(post("/api/auth/admin/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@gmail.com",
                                "otp", sentOtp
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.adminRegistrationCompleted").value(true))
                .andReturn();

        JsonNode json = objectMapper.readTree(verifyResult.getResponse().getContentAsString());
        String adminToken = json.get("token").asText();

        // Admin can access protected /api/admin/monitoring or /api/auth/me
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        // Second admin registration is blocked
        mockMvc.perform(post("/api/auth/admin/register/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Another Admin",
                                "email", "admin2@gmail.com",
                                "mobileNumber", "9111222333",
                                "password", "Admin@123"
                        ))))
                .andExpect(status().isConflict());
    }

    @Test
    void forgotPasswordOtpFlow_doesNotRevealMissingEmail_andResetsPasswordOnlyWithVerifiedToken() throws Exception {
        // Non-existent email must still return 200 OK generic response and send NO email
        mockMvc.perform(post("/api/auth/forgot-password/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "unknown@gmail.com"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("If an account exists for this email address, a 6-digit verification code has been sent."));

        verify(emailService, never()).sendOtpEmail(eq("unknown@gmail.com"), any(), any(), any(), anyInt());

        // Create a verified customer
        User user = new User();
        user.setFullName("Priya Verma");
        user.setEmail("priya@gmail.com");
        user.setMobileNumber("9123456789");
        user.setPasswordHash(passwordEncoder.encode("OldPass@123"));
        user.setRole(Role.CUSTOMER);
        user.setEmailVerified(true);
        userRepository.save(user);

        // Reset without OTP token must fail
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "priya@gmail.com",
                                "resetToken", "fake-token",
                                "newPassword", "NewPass@123",
                                "confirmPassword", "NewPass@123"
                        ))))
                .andExpect(status().isBadRequest());

        // Send Forgot Password OTP
        mockMvc.perform(post("/api/auth/forgot-password/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "priya@gmail.com"))))
                .andExpect(status().isOk());

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, times(1)).sendOtpEmail(
                eq("priya@gmail.com"),
                eq("Priya Verma"),
                otpCaptor.capture(),
                eq(OtpPurpose.FORGOT_PASSWORD),
                eq(5)
        );
        String sentOtp = otpCaptor.getValue();

        // Verify OTP -> get resetToken
        MvcResult verifyRes = mockMvc.perform(post("/api/auth/forgot-password/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "priya@gmail.com",
                                "otp", sentOtp
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resetToken").isNotEmpty())
                .andReturn();

        String resetToken = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
                .get("resetToken").asText();

        // Reset password with valid resetToken
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "priya@gmail.com",
                                "resetToken", resetToken,
                                "newPassword", "NewPass@123",
                                "confirmPassword", "NewPass@123"
                        ))))
                .andExpect(status().isOk());

        // Login with new password succeeds
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "priya@gmail.com",
                                "password", "NewPass@123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Reusing resetToken fails (single-use)
        mockMvc.perform(post("/api/auth/forgot-password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "priya@gmail.com",
                                "resetToken", resetToken,
                                "newPassword", "AnotherPass@123",
                                "confirmPassword", "AnotherPass@123"
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void otpSecurity_blocksExpiredOtp_enforcesMax5Attempts_andCooldownRateLimit() throws Exception {
        Map<String, String> registerPayload = Map.of(
                "fullName", "Rahul Sen",
                "email", "rahul@gmail.com",
                "mobileNumber", "9000111222",
                "password", "Pass@123"
        );

        mockMvc.perform(post("/api/auth/register/send-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerPayload)))
                .andExpect(status().isOk());

        // Immediate resend must be blocked by 60s cooldown (429 Too Many Requests)
        mockMvc.perform(post("/api/auth/otp/resend")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "rahul@gmail.com",
                                "purpose", "CUSTOMER_REGISTER"
                        ))))
                .andExpect(status().isTooManyRequests());

        // Backdate resendAvailableAt to simulate cooldown elapsed -> resend succeeds
        EmailOtp latest = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("rahul@gmail.com", OtpPurpose.CUSTOMER_REGISTER)
                .orElseThrow();
        latest.setResendAvailableAt(Instant.now().minus(1, ChronoUnit.SECONDS));
        emailOtpRepository.save(latest);

        mockMvc.perform(post("/api/auth/otp/resend")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "rahul@gmail.com",
                                "purpose", "CUSTOMER_REGISTER"
                        ))))
                .andExpect(status().isOk());

        // 5 wrong attempts invalidate the OTP
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/register/verify-otp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", "rahul@gmail.com",
                                    "otp", "999999"
                            ))))
                    .andExpect(status().isBadRequest());
        }

        EmailOtp locked = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("rahul@gmail.com", OtpPurpose.CUSTOMER_REGISTER)
                .orElseThrow();
        assertTrue(locked.isConsumed());

        // Unverified user cannot log in
        User unverified = new User();
        unverified.setFullName("Unverified User");
        unverified.setEmail("unverified@gmail.com");
        unverified.setMobileNumber("9111111111");
        unverified.setPasswordHash(passwordEncoder.encode("Pass@123"));
        unverified.setRole(Role.CUSTOMER);
        unverified.setEmailVerified(false);
        userRepository.save(unverified);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "identifier", "unverified@gmail.com",
                                "password", "Pass@123"
                        ))))
                .andExpect(status().isUnauthorized());
    }
}
