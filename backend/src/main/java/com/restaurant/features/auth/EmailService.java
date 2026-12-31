package com.restaurant.features.auth;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final String mailUsername;
    private final String mailFrom;
    private final String mailFromName;
    private final boolean failOnMissingConfig;

    public EmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${app.mail.from:}") String mailFrom,
            @Value("${app.mail.from-name:Chourasiya Chinese}") String mailFromName,
            @Value("${app.mail.fail-on-missing-config:false}") boolean failOnMissingConfig
    ) {
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailUsername = mailUsername == null ? "" : mailUsername.trim();
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
        this.mailFromName = (mailFromName == null || mailFromName.isBlank()) ? "Chourasiya Chinese" : mailFromName.trim();
        this.failOnMissingConfig = failOnMissingConfig;
    }

    public void sendOtpEmail(String toEmail, String recipientName, String otpCode, OtpPurpose purpose, int expiryMinutes) {
        String effectiveFrom = !mailFrom.isBlank() ? mailFrom : mailUsername;
        if (mailSender == null || mailUsername.isBlank() || effectiveFrom.isBlank()) {
            String msg = "SMTP email credentials (MAIL_USERNAME / MAIL_PASSWORD) are not configured.";
            if (failOnMissingConfig) {
                throw new IllegalStateException(msg);
            }
            log.warn("{} Skipping live email delivery to {} for purpose {}.", msg, toEmail, purpose);
            return;
        }

        String subject = buildSubject(purpose);
        String htmlBody = buildHtmlTemplate(recipientName, otpCode, purpose, expiryMinutes);

        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, StandardCharsets.UTF_8.name());
            helper.setTo(toEmail);
            helper.setSubject(subject);
            try {
                helper.setFrom(new InternetAddress(effectiveFrom, mailFromName, StandardCharsets.UTF_8.name()));
            } catch (UnsupportedEncodingException ex) {
                helper.setFrom(effectiveFrom);
            }
            helper.setText(htmlBody, true);
            mailSender.send(mimeMessage);
            log.info("OTP verification email sent to {} for {}", toEmail, purpose);
        } catch (MessagingException | MailException ex) {
            log.error("Failed to send OTP email to {} for {}: {}", toEmail, purpose, ex.getMessage());
            throw new IllegalStateException("Unable to send verification email right now. Please try again shortly.");
        }
    }

    private String buildSubject(OtpPurpose purpose) {
        return switch (purpose) {
            case CUSTOMER_REGISTER -> "Verify Your Email - Chourasiya Chinese Registration";
            case ADMIN_REGISTER -> "Admin Verification Code - Chourasiya Chinese";
            case FORGOT_PASSWORD -> "Password Reset OTP - Chourasiya Chinese";
        };
    }

    private String buildHtmlTemplate(String recipientName, String otpCode, OtpPurpose purpose, int expiryMinutes) {
        String safeName = (recipientName == null || recipientName.isBlank()) ? "Valued Guest" : escapeHtml(recipientName.trim());
        String actionHeading = switch (purpose) {
            case CUSTOMER_REGISTER -> "Complete Your Customer Registration";
            case ADMIN_REGISTER -> "Verify Your Admin Account Setup";
            case FORGOT_PASSWORD -> "Reset Your Account Password";
        };
        String actionDescription = switch (purpose) {
            case CUSTOMER_REGISTER -> "Thank you for choosing <strong>Chourasiya Chinese</strong>. Enter the 6-digit verification code below to verify your email address and create your customer account.";
            case ADMIN_REGISTER -> "You are setting up the primary administrator account for <strong>Chourasiya Chinese</strong>. Enter the 6-digit verification code below to complete admin registration.";
            case FORGOT_PASSWORD -> "We received a request to reset your <strong>Chourasiya Chinese</strong> account password. Enter the 6-digit verification code below to proceed.";
        };

        return """
                <!DOCTYPE html>
                <html lang="en">
                <head>
                  <meta charset="UTF-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                  <title>Chourasiya Chinese - Email Verification</title>
                </head>
                <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;padding:28px 14px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
                          <tr>
                            <td style="background:linear-gradient(135deg,#111827 0%,#7c2d12 100%);padding:28px 24px;text-align:center;">
                              <div style="font-size:28px;line-height:1.2;margin-bottom:6px;">&#127836;</div>
                              <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">Chourasiya <span style="color:#fb923c;">Chinese</span></div>
                              <div style="font-size:12px;color:#d4d4d8;margin-top:4px;letter-spacing:0.8px;text-transform:uppercase;">Fresh Indo-Chinese Kitchen</div>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:30px 26px 24px 26px;">
                              <h1 style="margin:0 0 10px 0;font-size:20px;font-weight:800;color:#18181b;">%s</h1>
                              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3f3f46;">Hello %s,</p>
                              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#3f3f46;">%s</p>
                              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;">
                                <tr>
                                  <td align="center" style="background-color:#fff7ed;border:2px dashed #ea580c;border-radius:12px;padding:18px 16px;">
                                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.4px;color:#c2410c;margin-bottom:6px;">Your 6-Digit Verification Code</div>
                                    <div style="font-size:34px;font-weight:900;letter-spacing:8px;color:#18181b;font-family:'Courier New',Courier,monospace;">%s</div>
                                    <div style="font-size:12px;color:#71717a;margin-top:8px;">Valid for <strong>%d minutes</strong></div>
                                  </td>
                                </tr>
                              </table>
                              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 16px 0;">
                                <tr>
                                  <td style="background-color:#fef2f2;border-left:4px solid #dc2626;border-radius:8px;padding:12px 14px;">
                                    <div style="font-size:12px;font-weight:700;color:#991b1b;margin-bottom:3px;">Security Warning</div>
                                    <div style="font-size:12px;line-height:1.5;color:#7f1d1d;">Do not share this OTP with anyone. Chourasiya Chinese staff will never ask you for this code over phone, WhatsApp, or email.</div>
                                  </td>
                                </tr>
                              </table>
                              <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">If you did not request this verification code, you can safely ignore this email.</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="background-color:#fafafa;border-top:1px solid #e4e4e7;padding:16px 24px;text-align:center;font-size:11px;color:#71717a;">
                              &copy; Chourasiya Chinese. This is an automated security email, please do not reply.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(actionHeading, safeName, actionDescription, escapeHtml(otpCode), expiryMinutes);
    }

    private String escapeHtml(String input) {
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
