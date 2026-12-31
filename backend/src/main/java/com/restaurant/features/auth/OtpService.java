package com.restaurant.features.auth;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
public class OtpService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final EmailOtpRepository emailOtpRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final int expirationMinutes;
    private final int resendCooldownSeconds;
    private final int maxAttempts;
    private final int rateLimitMaxRequests;
    private final int rateLimitWindowMinutes;
    private final int resetTokenExpirationMinutes;

    public OtpService(
            EmailOtpRepository emailOtpRepository,
            EmailService emailService,
            PasswordEncoder passwordEncoder,
            @Value("${app.otp.expiration-minutes:5}") int expirationMinutes,
            @Value("${app.otp.resend-cooldown-seconds:60}") int resendCooldownSeconds,
            @Value("${app.otp.max-attempts:5}") int maxAttempts,
            @Value("${app.otp.rate-limit-max-requests:5}") int rateLimitMaxRequests,
            @Value("${app.otp.rate-limit-window-minutes:15}") int rateLimitWindowMinutes,
            @Value("${app.otp.reset-token-expiration-minutes:10}") int resetTokenExpirationMinutes
    ) {
        this.emailOtpRepository = emailOtpRepository;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
        this.expirationMinutes = expirationMinutes;
        this.resendCooldownSeconds = resendCooldownSeconds;
        this.maxAttempts = maxAttempts;
        this.rateLimitMaxRequests = rateLimitMaxRequests;
        this.rateLimitWindowMinutes = rateLimitWindowMinutes;
        this.resetTokenExpirationMinutes = resetTokenExpirationMinutes;
    }

    public record OtpDispatchResult(int resendCooldownSeconds, int expiresInSeconds) {}

    @Transactional
    public OtpDispatchResult generateAndSendOtp(
            String email,
            String recipientName,
            OtpPurpose purpose,
            String pendingFullName,
            String pendingMobileNumber,
            String pendingPasswordHash
    ) {
        Instant now = Instant.now();
        enforceRateLimitAndCooldown(email, purpose, now);

        emailOtpRepository.invalidateActiveOtps(email, purpose);

        String otpCode = generateSixDigitOtp();

        EmailOtp record = new EmailOtp();
        record.setEmail(email);
        record.setPurpose(purpose);
        record.setOtpHash(passwordEncoder.encode(otpCode));
        record.setPendingFullName(pendingFullName);
        record.setPendingMobileNumber(pendingMobileNumber);
        record.setPendingPasswordHash(pendingPasswordHash);
        record.setExpiresAt(now.plus(expirationMinutes, ChronoUnit.MINUTES));
        record.setResendAvailableAt(now.plus(resendCooldownSeconds, ChronoUnit.SECONDS));
        record.setAttemptCount(0);
        record.setMaxAttempts(maxAttempts);
        record.setConsumed(false);
        record.setVerifiedForReset(false);
        emailOtpRepository.save(record);

        emailService.sendOtpEmail(email, recipientName, otpCode, purpose, expirationMinutes);

        return new OtpDispatchResult(resendCooldownSeconds, expirationMinutes * 60);
    }

    @Transactional(readOnly = true)
    public Optional<EmailOtp> findLatestOtp(String email, OtpPurpose purpose) {
        return emailOtpRepository.findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(email, purpose);
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public EmailOtp verifyAndConsumeOtp(String email, OtpPurpose purpose, String rawOtp) {
        String otp = rawOtp == null ? "" : rawOtp.trim();
        if (!otp.matches("^\\d{6}$")) {
            throw new BadRequestException("Please enter a valid 6-digit OTP.");
        }

        EmailOtp record = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeAndConsumedFalseOrderByCreatedAtDesc(email, purpose)
                .orElseThrow(() -> new BadRequestException("Invalid or expired OTP. Please request a new verification code."));

        Instant now = Instant.now();
        if (now.isAfter(record.getExpiresAt())) {
            record.setConsumed(true);
            emailOtpRepository.save(record);
            throw new BadRequestException("This OTP has expired. Please request a new verification code.");
        }

        if (record.getAttemptCount() >= record.getMaxAttempts()) {
            record.setConsumed(true);
            emailOtpRepository.save(record);
            throw new BadRequestException("Maximum incorrect OTP attempts exceeded. Please request a new verification code.");
        }

        if (!passwordEncoder.matches(otp, record.getOtpHash())) {
            int nextAttempts = record.getAttemptCount() + 1;
            record.setAttemptCount(nextAttempts);
            if (nextAttempts >= record.getMaxAttempts()) {
                record.setConsumed(true);
                emailOtpRepository.save(record);
                throw new BadRequestException("Maximum incorrect OTP attempts exceeded. Please request a new verification code.");
            }
            emailOtpRepository.save(record);
            int remaining = record.getMaxAttempts() - nextAttempts;
            throw new BadRequestException("Incorrect OTP. " + remaining + " attempt" + (remaining == 1 ? "" : "s") + " remaining.");
        }

        record.setConsumed(true);
        return emailOtpRepository.save(record);
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public String verifyForgotPasswordOtp(String email, String rawOtp) {
        EmailOtp record = verifyAndConsumeOtp(email, OtpPurpose.FORGOT_PASSWORD, rawOtp);

        byte[] tokenBytes = new byte[32];
        SECURE_RANDOM.nextBytes(tokenBytes);
        String resetToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);

        record.setVerifiedForReset(true);
        record.setResetTokenHash(sha256Hex(resetToken));
        record.setResetTokenExpiresAt(Instant.now().plus(resetTokenExpirationMinutes, ChronoUnit.MINUTES));
        emailOtpRepository.save(record);

        return resetToken;
    }

    @Transactional
    public void consumeResetToken(String email, String resetToken) {
        if (resetToken == null || resetToken.isBlank()) {
            throw new BadRequestException("OTP verification is required before resetting your password.");
        }
        String tokenHash = sha256Hex(resetToken.trim());
        EmailOtp record = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeAndVerifiedForResetTrueAndResetTokenHashOrderByCreatedAtDesc(
                        email,
                        OtpPurpose.FORGOT_PASSWORD,
                        tokenHash
                )
                .orElseThrow(() -> new BadRequestException("Invalid or expired password reset session. Please verify your email OTP again."));

        if (record.getResetTokenExpiresAt() == null || Instant.now().isAfter(record.getResetTokenExpiresAt())) {
            record.setResetTokenHash(null);
            record.setResetTokenExpiresAt(null);
            emailOtpRepository.save(record);
            throw new BadRequestException("Your password reset session has expired. Please request a new OTP.");
        }

        record.setResetTokenHash(null);
        record.setResetTokenExpiresAt(null);
        emailOtpRepository.save(record);
    }

    public int getResendCooldownSeconds() {
        return resendCooldownSeconds;
    }

    public int getExpirationSeconds() {
        return expirationMinutes * 60;
    }

    private void enforceRateLimitAndCooldown(String email, OtpPurpose purpose, Instant now) {
        Optional<EmailOtp> latestOpt = emailOtpRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(email, purpose);
        if (latestOpt.isPresent()) {
            EmailOtp latest = latestOpt.get();
            if (now.isBefore(latest.getResendAvailableAt())) {
                long waitSeconds = Math.max(1L, Duration.between(now, latest.getResendAvailableAt()).getSeconds());
                throw new TooManyRequestsException(
                        "Please wait " + waitSeconds + " seconds before requesting a new OTP.",
                        waitSeconds
                );
            }
        }

        Instant windowStart = now.minus(rateLimitWindowMinutes, ChronoUnit.MINUTES);
        long recentRequests = emailOtpRepository.countByEmailIgnoreCaseAndCreatedAtAfter(email, windowStart);
        if (recentRequests >= rateLimitMaxRequests) {
            throw new TooManyRequestsException(
                    "Too many OTP requests for this email. Please wait " + rateLimitWindowMinutes + " minutes before trying again.",
                    rateLimitWindowMinutes * 60L
            );
        }
    }

    private String generateSixDigitOtp() {
        int code = SECURE_RANDOM.nextInt(1_000_000);
        return String.format("%06d", code);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
