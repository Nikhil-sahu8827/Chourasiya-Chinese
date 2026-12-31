package com.restaurant.features.orders;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "orders",
        indexes = {
                @Index(name = "idx_orders_status_created", columnList = "orderStatus, createdAt"),
                @Index(name = "idx_orders_user_created", columnList = "userId, createdAt"),
                @Index(name = "idx_orders_number", columnList = "orderNumber", unique = true)
        }
)
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String orderNumber;

    private Long userId;

    @Column(nullable = false, length = 120)
    private String customerName;

    @Column(nullable = false, length = 25)
    private String customerMobile;

    @Column(nullable = false, length = 500)
    private String deliveryAddress;

    @Column(length = 120)
    private String houseFlatNumber;

    @Column(length = 200)
    private String areaLandmark;

    @Column(length = 100)
    private String city;

    @Column(length = 20)
    private String pinCode;

    @Column(length = 500)
    private String deliveryInstructions;

    @Column(precision = 10, scale = 2)
    private BigDecimal itemSubtotal;

    @Column(precision = 10, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(precision = 10, scale = 2)
    private BigDecimal deliveryCharge = BigDecimal.ZERO;

    @Column(precision = 10, scale = 2)
    private BigDecimal freeDeliveryDiscount = BigDecimal.ZERO;

    private Long appliedOfferId;

    @Column(length = 150)
    private String appliedOfferTitle;

    @Column(length = 300)
    private String appliedOfferDetails;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Column(nullable = false, length = 20)
    private String paymentMode = "COD";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private OrderStatus orderStatus = OrderStatus.PENDING;

    @Column(length = 300)
    private String rejectionReason;

    private Double latitude;

    private Double longitude;

    private Long assignedDeliveryBoyId;

    private Instant assignedAt;

    private Integer estimatedDeliveryMinutes;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<OrderItem> items = new ArrayList<>();

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void addItem(OrderItem item) {
        item.setOrder(this);
        this.items.add(item);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public void setOrderNumber(String orderNumber) {
        this.orderNumber = orderNumber;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getCustomerMobile() {
        return customerMobile;
    }

    public void setCustomerMobile(String customerMobile) {
        this.customerMobile = customerMobile;
    }

    public String getDeliveryAddress() {
        return deliveryAddress;
    }

    public void setDeliveryAddress(String deliveryAddress) {
        this.deliveryAddress = deliveryAddress;
    }

    public String getHouseFlatNumber() {
        return houseFlatNumber;
    }

    public void setHouseFlatNumber(String houseFlatNumber) {
        this.houseFlatNumber = houseFlatNumber;
    }

    public String getAreaLandmark() {
        return areaLandmark;
    }

    public void setAreaLandmark(String areaLandmark) {
        this.areaLandmark = areaLandmark;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getPinCode() {
        return pinCode;
    }

    public void setPinCode(String pinCode) {
        this.pinCode = pinCode;
    }

    public String getDeliveryInstructions() {
        return deliveryInstructions;
    }

    public void setDeliveryInstructions(String deliveryInstructions) {
        this.deliveryInstructions = deliveryInstructions;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public BigDecimal getItemSubtotal() {
        return itemSubtotal;
    }

    public void setItemSubtotal(BigDecimal itemSubtotal) {
        this.itemSubtotal = itemSubtotal;
    }

    public BigDecimal getDiscountAmount() {
        return discountAmount;
    }

    public void setDiscountAmount(BigDecimal discountAmount) {
        this.discountAmount = discountAmount;
    }

    public BigDecimal getDeliveryCharge() {
        return deliveryCharge;
    }

    public void setDeliveryCharge(BigDecimal deliveryCharge) {
        this.deliveryCharge = deliveryCharge;
    }

    public BigDecimal getFreeDeliveryDiscount() {
        return freeDeliveryDiscount;
    }

    public void setFreeDeliveryDiscount(BigDecimal freeDeliveryDiscount) {
        this.freeDeliveryDiscount = freeDeliveryDiscount;
    }

    public Long getAppliedOfferId() {
        return appliedOfferId;
    }

    public void setAppliedOfferId(Long appliedOfferId) {
        this.appliedOfferId = appliedOfferId;
    }

    public String getAppliedOfferTitle() {
        return appliedOfferTitle;
    }

    public void setAppliedOfferTitle(String appliedOfferTitle) {
        this.appliedOfferTitle = appliedOfferTitle;
    }

    public String getAppliedOfferDetails() {
        return appliedOfferDetails;
    }

    public void setAppliedOfferDetails(String appliedOfferDetails) {
        this.appliedOfferDetails = appliedOfferDetails;
    }

    public String getPaymentMode() {
        return paymentMode;
    }

    public void setPaymentMode(String paymentMode) {
        this.paymentMode = paymentMode;
    }

    public OrderStatus getOrderStatus() {
        return orderStatus;
    }

    public void setOrderStatus(OrderStatus orderStatus) {
        this.orderStatus = orderStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public Long getAssignedDeliveryBoyId() {
        return assignedDeliveryBoyId;
    }

    public void setAssignedDeliveryBoyId(Long assignedDeliveryBoyId) {
        this.assignedDeliveryBoyId = assignedDeliveryBoyId;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public void setAssignedAt(Instant assignedAt) {
        this.assignedAt = assignedAt;
    }

    public Integer getEstimatedDeliveryMinutes() {
        return estimatedDeliveryMinutes;
    }

    public void setEstimatedDeliveryMinutes(Integer estimatedDeliveryMinutes) {
        this.estimatedDeliveryMinutes = estimatedDeliveryMinutes;
    }

    public List<OrderItem> getItems() {
        return items;
    }

    public void setItems(List<OrderItem> items) {
        this.items = items;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
