package com.restaurant.features.delivery;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Computes great-circle geographical distances using the Haversine formula.
 * Eligibility comparisons ALWAYS use the raw unrounded decimal value so that
 * a distance of 2.504 KM is strictly treated as greater than 2.5 KM.
 */
public final class DeliveryDistanceCalculator {

    public static final double EARTH_RADIUS_KM = 6371.0;

    private DeliveryDistanceCalculator() {}

    public static boolean isValidCoordinate(Double latitude, Double longitude) {
        if (latitude == null || longitude == null) {
            return false;
        }
        if (!Double.isFinite(latitude) || !Double.isFinite(longitude)) {
            return false;
        }
        return latitude >= -90.0 && latitude <= 90.0
                && longitude >= -180.0 && longitude <= 180.0;
    }

    /**
     * Returns the exact unrounded Haversine distance in kilometers.
     */
    public static double calculateDistanceKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double radLat1 = Math.toRadians(lat1);
        double radLat2 = Math.toRadians(lat2);

        double sinHalfLat = Math.sin(dLat / 2.0);
        double sinHalfLon = Math.sin(dLon / 2.0);

        double a = (sinHalfLat * sinHalfLat)
                + (Math.cos(radLat1) * Math.cos(radLat2) * sinHalfLon * sinHalfLon);
        double clampedA = Math.min(1.0, Math.max(0.0, a));
        double c = 2.0 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1.0 - clampedA));
        return EARTH_RADIUS_KM * c;
    }

    /**
     * Returns true iff rawDistanceKm <= maxRadiusKm (no rounding before check).
     */
    public static boolean isWithinRadius(double rawDistanceKm, double maxRadiusKm) {
        if (!Double.isFinite(rawDistanceKm) || !Double.isFinite(maxRadiusKm) || maxRadiusKm <= 0.0) {
            return false;
        }
        return rawDistanceKm <= maxRadiusKm;
    }

    /**
     * Rounds distance to 2 decimal places strictly for API display purposes.
     */
    public static double roundForDisplay(double rawDistanceKm) {
        return BigDecimal.valueOf(rawDistanceKm)
                .setScale(2, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
