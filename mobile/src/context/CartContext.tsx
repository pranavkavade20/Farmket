import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { 
  Cart, 
  Order,
  fetchCart, 
  addToCart as apiAddToCart, 
  updateCartItem as apiUpdateCartItem, 
  removeCartItem as apiRemoveCartItem, 
  createOrder as apiCreateOrder,
  PlaceOrderPayload
} from '../api/orders';
import { useAuth } from './AuthContext';

interface CartContextType {
  cart: Cart | null;
  loading: boolean;
  itemCount: number;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, isPrebooking?: boolean) => Promise<void>;
  updateQuantity: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  checkout: (payload: PlaceOrderPayload | string) => Promise<Order>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  const refreshCart = useCallback(async () => {
    if (!user || user.user_type !== 'buyer') {
      setCart(null);
      return;
    }
    try {
      setLoading(true);
      const data = await fetchCart();
      setCart(data);
    } catch (error) {
      console.log('[Cart] Fetch cart notice:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.user_type !== 'buyer') {
      return;
    }
    let isCancelled = false;
    fetchCart()
      .then((data) => {
        if (!isCancelled) {
          setCart(data);
        }
      })
      .catch((error) => {
        console.log('[Cart] Fetch cart notice:', error);
      });

    return () => {
      isCancelled = true;
    };
  }, [user]);

  const addToCart = async (productId: number, quantity = 1, isPrebooking = false) => {
    try {
      await apiAddToCart(productId, quantity, isPrebooking);
      await refreshCart();
    } catch (error) {
      console.error('Failed to add to cart:', error);
      throw error;
    }
  };

  const updateQuantity = async (itemId: number, quantity: number) => {
    try {
      await apiUpdateCartItem(itemId, quantity);
      await refreshCart();
    } catch (error) {
      console.error('Failed to update quantity:', error);
      throw error;
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      await apiRemoveCartItem(itemId);
      await refreshCart();
    } catch (error) {
      console.error('Failed to remove item:', error);
      throw error;
    }
  };

  const checkout = async (payload: PlaceOrderPayload | string) => {
    try {
      const order = await apiCreateOrder(payload);
      await refreshCart();
      return order;
    } catch (error) {
      console.error('Failed to checkout:', error);
      throw error;
    }
  };

  const activeCart = (!user || user.user_type !== 'buyer') ? null : cart;
  const itemCount = activeCart?.items?.reduce((total, item) => total + (item.quantity || 0), 0) || 0;

  return (
    <CartContext.Provider 
      value={{ 
        cart: activeCart, 
        loading, 
        itemCount, 
        refreshCart, 
        addToCart, 
        updateQuantity, 
        removeItem, 
        checkout 
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
