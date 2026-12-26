package com.restaurant.features.deliveryboy;

/**
 * Formats phone numbers consistently across delivery boy accounts.
 */
public final class WhatsAppUrlHelper {

    private WhatsAppUrlHelper() {}

    /**
     * Strips all non-digits and ensures Indian country code (91) when a 10-digit number is provided.
     */
    public static String normalizeForWhatsApp(String rawNumber) {
        if (rawNumber == null) {
            return "";
        }
        String digits = rawNumber.replaceAll("\\D", "");
        if (digits.isEmpty()) {
            return "";
        }
        if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        if (digits.length() == 10) {
            return "91" + digits;
        }
        return digits;
    }

    /**
     * Normalizes a mobile number to standard 10-digit format (matching existing User/Auth conventions).
     */
    public static String normalizeLocalMobile(String rawNumber) {
        if (rawNumber == null) {
            return "";
        }
        String digits = rawNumber.replaceAll("\\D", "");
        if (digits.length() == 11 && digits.startsWith("0")) {
            return digits.substring(1);
        }
        if (digits.length() > 10 && digits.startsWith("91")) {
            return digits.substring(digits.length() - 10);
        }
        return digits;
    }
}
