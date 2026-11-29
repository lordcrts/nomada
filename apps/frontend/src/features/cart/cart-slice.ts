import { type PayloadAction, createSlice } from '@reduxjs/toolkit';
import { checkoutActions } from '../checkout/checkout-slice';

/** Lo que el cliente está eligiendo en la página de producto. */
export interface Selection {
  readonly colorKey: string;
  readonly size: string | null;
  readonly quantity: number;
}

export interface CartItem {
  readonly productId: string;
  readonly variantId: string;
  readonly colorKey: string;
  readonly colorName: string;
  readonly size: string;
  readonly quantity: number;
}

export interface CartState {
  readonly selection: Selection;
  /** Tienda de un solo producto: el carrito tiene como máximo una línea. */
  readonly item: CartItem | null;
  readonly open: boolean;
}

export const initialCartState: CartState = {
  selection: { colorKey: 'sunset', size: null, quantity: 1 },
  item: null,
  open: false,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: initialCartState,
  reducers: {
    selectColor(state, action: PayloadAction<string>) {
      state.selection = { colorKey: action.payload, size: null, quantity: 1 };
    },
    selectSize(state, action: PayloadAction<string>) {
      state.selection.size = action.payload;
      state.selection.quantity = 1;
    },
    setQuantity(state, action: PayloadAction<number>) {
      state.selection.quantity = Math.max(1, action.payload);
    },
    /** La misma variante acumula unidades (con tope); otra variante reemplaza la línea. */
    add(state, action: PayloadAction<{ item: CartItem; maxUnits: number }>) {
      const { item, maxUnits } = action.payload;
      const quantity =
        state.item?.variantId === item.variantId ? state.item.quantity + item.quantity : item.quantity;
      state.item = { ...item, quantity: Math.min(quantity, maxUnits) };
    },
    setItemQuantity(state, action: PayloadAction<number>) {
      if (!state.item) return;
      if (action.payload <= 0) state.item = null;
      else state.item.quantity = action.payload;
    },
    open(state) {
      state.open = true;
    },
    close(state) {
      state.open = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // Abrir el checkout cierra el carrito.
      .addCase(checkoutActions.startCheckout, (state) => {
        state.open = false;
      })
      // Una compra exitosa vacía el carrito.
      .addCase(checkoutActions.finished, (state, action) => {
        if (action.payload.kind !== 'approved') return;
        state.item = null;
        state.selection = { ...state.selection, size: null, quantity: 1 };
      });
  },
});

export const cartActions = cartSlice.actions;
export const cartReducer = cartSlice.reducer;
