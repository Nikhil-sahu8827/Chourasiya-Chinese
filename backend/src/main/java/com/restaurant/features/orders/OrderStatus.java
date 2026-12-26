package com.restaurant.features.orders;

public enum OrderStatus {
    PENDING,
    ACCEPTED,
    WAITING_FOR_DELIVERY_BOY,
    DELIVERY_BOY_ASSIGNED,
    PREPARING,
    READY,
    PICKED_UP,
    OUT_FOR_DELIVERY,
    COMPLETED,
    REJECTED,
    CANCELLED
}
