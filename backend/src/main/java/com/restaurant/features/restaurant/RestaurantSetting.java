package com.restaurant.features.restaurant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "restaurant_settings")
public class RestaurantSetting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String restaurantName = "Chourasiya Chinese 🍜";

    @Column(nullable = false, length = 400)
    private String restaurantAddress = "Chourasiya Chinese Kitchen, Main Market Road";

    @Column(nullable = false, length = 25)
    private String whatsappNumber = "919876543210";

    @Column(nullable = false, length = 60)
    private String timezone = "Asia/Kolkata";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal minimumOrderAmount = BigDecimal.valueOf(150);

    @Column(precision = 10, scale = 2, columnDefinition = "numeric(10,2) default 30.00")
    private BigDecimal deliveryCharge = BigDecimal.valueOf(30);

    @Column(nullable = false)
    private Double restaurantLatitude = 22.7676454;

    @Column(nullable = false)
    private Double restaurantLongitude = 75.8577363;

    @Column(nullable = false)
    private Double maxDeliveryRadiusKm = 2.5;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean homeDeliveryEnabled = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ManualOverride manualOverride = ManualOverride.AUTO;

    private Instant overrideExpiresAt;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getRestaurantName() {
        return restaurantName;
    }

    public void setRestaurantName(String restaurantName) {
        this.restaurantName = restaurantName;
    }

    public String getRestaurantAddress() {
        return restaurantAddress;
    }

    public void setRestaurantAddress(String restaurantAddress) {
        this.restaurantAddress = restaurantAddress;
    }

    public String getWhatsappNumber() {
        return whatsappNumber;
    }

    public void setWhatsappNumber(String whatsappNumber) {
        this.whatsappNumber = whatsappNumber;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public BigDecimal getMinimumOrderAmount() {
        return minimumOrderAmount;
    }

    public void setMinimumOrderAmount(BigDecimal minimumOrderAmount) {
        this.minimumOrderAmount = minimumOrderAmount;
    }

    public Double getRestaurantLatitude() {
        return restaurantLatitude;
    }

    public void setRestaurantLatitude(Double restaurantLatitude) {
        this.restaurantLatitude = restaurantLatitude;
    }

    public Double getRestaurantLongitude() {
        return restaurantLongitude;
    }

    public void setRestaurantLongitude(Double restaurantLongitude) {
        this.restaurantLongitude = restaurantLongitude;
    }

    public Double getMaxDeliveryRadiusKm() {
        return maxDeliveryRadiusKm;
    }

    public void setMaxDeliveryRadiusKm(Double maxDeliveryRadiusKm) {
        this.maxDeliveryRadiusKm = maxDeliveryRadiusKm;
    }

    public boolean isHomeDeliveryEnabled() {
        return homeDeliveryEnabled;
    }

    public void setHomeDeliveryEnabled(boolean homeDeliveryEnabled) {
        this.homeDeliveryEnabled = homeDeliveryEnabled;
    }

    public ManualOverride getManualOverride() {
        return manualOverride;
    }

    public void setManualOverride(ManualOverride manualOverride) {
        this.manualOverride = manualOverride;
    }

    public Instant getOverrideExpiresAt() {
        return overrideExpiresAt;
    }

    public void setOverrideExpiresAt(Instant overrideExpiresAt) {
        this.overrideExpiresAt = overrideExpiresAt;
    }

    public BigDecimal getDeliveryCharge() {
        return deliveryCharge;
    }

    public void setDeliveryCharge(BigDecimal deliveryCharge) {
        this.deliveryCharge = deliveryCharge;
    }
}
