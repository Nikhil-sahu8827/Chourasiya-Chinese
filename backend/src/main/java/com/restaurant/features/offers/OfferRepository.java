package com.restaurant.features.offers;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OfferRepository extends JpaRepository<Offer, Long> {

    List<Offer> findAllByOrderByPriorityDescMinOrderAmountAscIdAsc();

    List<Offer> findByActiveTrueOrderByPriorityDescMinOrderAmountAscIdAsc();
}
