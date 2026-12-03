import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
  orderService,
  type Cart,
  type CartItemDetail,
} from '@/features/orders/services/orderService';
import type { Product } from '@/types';
import { toast } from "sonner";

interface CartState {
  cart: Cart | null;
  loading: boolean;
  error: string | null;
}

const initialState: CartState = {
  cart: null,
  loading: false,
  error: null,
};

export const refreshCartThunk = createAsyncThunk('cart/refresh', async (_, { rejectWithValue }) => {
  try {
    const data = await orderService.getCart();
    return { ...data, items: data.items ?? [] };
  } catch (err: unknown) {
    return rejectWithValue((err as { message?: string })?.message || 'Failed to refresh cart');
  }
});

export const addToCartThunk = createAsyncThunk('cart/add', async ({ product, quantity = 1 }: { product: Product; quantity?: number }, { dispatch, rejectWithValue }) => {
  try {
    await orderService.addToCart(product.id, quantity);
    await dispatch(refreshCartThunk()).unwrap();
    toast.success(`${quantity > 1 ? `${quantity} x ` : ''}${product.name} added to cart!`);
  } catch (err: unknown) {
    const error = err as { response?: { data?: { error?: string } }, message?: string };
    const message = error.response?.data?.error || error.message || 'Failed to add to cart';
    toast.error(message);
    return rejectWithValue(message);
  }
});

export const removeItemThunk = createAsyncThunk('cart/remove', async (itemId: number, { rejectWithValue }) => {
  try {
    await orderService.removeCartItem(itemId);
    toast.success('Item removed');
    return itemId;
  } catch (err: unknown) {
    toast.error('Failed to remove item');
    return rejectWithValue((err as { message?: string })?.message || 'Failed to remove item');
  }
});

export const updateQuantityThunk = createAsyncThunk('cart/updateQuantity', async ({ itemId, quantity }: { itemId: number; quantity: number }, { dispatch, rejectWithValue }) => {
  if (quantity < 1) {
    return dispatch(removeItemThunk(itemId)).unwrap();
  }
  try {
    const updated = await orderService.updateCartItem(itemId, quantity);
    return { itemId, updated: updated as CartItemDetail };
  } catch (err: unknown) {
    const error = err as { response?: { data?: { error?: string } }, message?: string };
    const message = error.response?.data?.error || error.message || 'Failed to update quantity';
    toast.error(message);
    return rejectWithValue(message);
  }
});

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    clearCartLocal: (state) => {
      state.cart = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(refreshCartThunk.pending, (state) => {
        if (!state.cart) {
          state.loading = true;
        }
        state.error = null;
      })
      .addCase(refreshCartThunk.fulfilled, (state, action) => {
        state.cart = action.payload;
        state.loading = false;
        state.error = null;
      })
      .addCase(refreshCartThunk.rejected, (state, action) => {
        state.loading = false;
        state.error =
          (typeof action.payload === 'string' && action.payload) ||
          'Could not load your harvest basket.';
      })
      .addCase(removeItemThunk.fulfilled, (state, action) => {
        const itemId = action.payload as number;
        if (state.cart) {
          state.cart.items = state.cart.items.filter((i) => i.id !== itemId);
        }
      })
      .addCase(updateQuantityThunk.fulfilled, (state, action) => {
        // action.payload could be the result of remove or update
        // If it was remove, it would have returned `itemId` (number)
        // If it was update, it returned `{ itemId, updated }`
        if (typeof action.payload === 'object' && action.payload !== null && 'updated' in action.payload) {
          const { itemId, updated } = action.payload as { itemId: number, updated: CartItemDetail };
          if (state.cart) {
            state.cart.items = state.cart.items.map((i) => (i.id === itemId ? updated : i));
          }
        }
      });
  },
});

export const { clearCartLocal } = cartSlice.actions;

// Derived selector
export const selectItemCount = (state: { cart: CartState }) => 
  (state.cart.cart?.items ?? []).reduce((s, i) => s + i.quantity, 0);

export default cartSlice.reducer;
