package com.restaurant.features.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface EmailOtpRepository extends JpaRepository<EmailOtp, Long> {

    Optional<EmailOtp> findFirstByEmailIgnoreCaseAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            String email,
            OtpPurpose purpose
    );

    Optional<EmailOtp> findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
            String email,
            OtpPurpose purpose
    );

    Optional<EmailOtp> findFirstByEmailIgnoreCaseAndPurposeAndVerifiedForResetTrueAndResetTokenHashOrderByCreatedAtDesc(
            String email,
            OtpPurpose purpose,
            String resetTokenHash
    );

    long countByEmailIgnoreCaseAndCreatedAtAfter(String email, Instant since);

    @Modifying
    @Query("UPDATE EmailOtp o SET o.consumed = true WHERE LOWER(o.email) = LOWER(:email) AND o.purpose = :purpose AND o.consumed = false")
    int invalidateActiveOtps(@Param("email") String email, @Param("purpose") OtpPurpose purpose);
}
