import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { offerApi } from '../api/offerApi';
import { evaluateBestOffer } from '../utils/offerEvaluator';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('cart_items');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeOffers, setActiveOffers] = useState([]);
  const [baseDeliveryCharge, setBaseDeliveryCharge] = useState(30);
  const [offersLoading, setOffersLoading] = useState(true);

  const refreshOffers = useCallback(async () => {
    try {
      const res = await offerApi.getActiveOffers();
      setActiveOffers(Array.isArray(res.data?.offers) ? res.data.offers : []);
      if (res.data?.baseDeliveryCharge != null) {
        setBaseDeliveryCharge(Number(res.data.baseDeliveryCharge));
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setOffersLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOffers();
  }, [refreshOffers]);

  useEffect(() => {
    localStorage.setItem('cart_items', JSON.stringify(items));
  }, [items]);

  const addToCart = (foodItem, quantity = 1) => {
    if (!foodItem.available) {
      toast.error(`${foodItem.name} is currently sold out!`);
      return;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i.foodItem.id === foodItem.id);
      if (existing) {
        return prev.map((i) =>
          i.foodItem.id === foodItem.id
            ? { ...i, quantity: i.quantity + quantity }
            : i
        );
      } else {
        return [...prev, { foodItem, quantity }];
      }
    });
  };

  const updateQuantity = (foodItemId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(foodItemId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.foodItem.id === foodItemId ? { ...i, quantity: newQty } : i
      )
    );
  };

  const removeFromCart = (foodItemId) => {
    setItems((prev) => prev.filter((i) => i.foodItem.id !== foodItemId));
    toast('Item removed from cart', { icon: '🗑️' });
  };

  const clearCart = () => {
    setItems([]);
    localStorage.removeItem('cart_items');
  };

  const cartCount = items.reduce((acc, curr) => acc + curr.quantity, 0);
  const subtotal = items.reduce(
    (acc, curr) => acc + Number(curr.foodItem.price) * curr.quantity,
    0
  );

  const offerEvaluation = useMemo(
    () => evaluateBestOffer(subtotal, baseDeliveryCharge, activeOffers),
    [subtotal, baseDeliveryCharge, activeOffers]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        subtotal,
        activeOffers,
        baseDeliveryCharge,
        offersLoading,
        refreshOffers,
        offerEvaluation,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
