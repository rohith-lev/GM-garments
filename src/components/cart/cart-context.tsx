"use client";

import * as React from "react";

export type CartItemState = {
  id: string; // variantId
  productId: string;
  name: string;
  brandName: string | null;
  sku: string;
  size: string | null;
  colorName: string | null;
  pricePaise: number;
  mrpPaise: number;
  gstRate?: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
};

type CartContextType = {
  items: CartItemState[];
  totalQuantity: number;
  subtotalPaise: number;
  gstPaise: number;
  savingsPaise: number;
  addItem: (
    item: Omit<CartItemState, "quantity">,
    quantity?: number,
    options?: { openCart?: boolean },
  ) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  buyNowItem: CartItemState | null;
  startBuyNow: (item: Omit<CartItemState, "quantity">, quantity?: number) => void;
  clearBuyNow: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
};

const CartContext = React.createContext<CartContextType | null>(null);

const STORAGE_KEY = "gm_store_cart_v1";
const BUY_NOW_STORAGE_KEY = "gm_buy_now_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItemState[]>([]);
  const [buyNowItem, setBuyNowItem] = React.useState<CartItemState | null>(null);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [isCartOpen, setIsCartOpen] = React.useState(false);

  // Initialize from localStorage / sessionStorage after client hydration
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const storedBuyNow = sessionStorage.getItem(BUY_NOW_STORAGE_KEY);
      if (storedBuyNow) {
        const parsedBuyNow = JSON.parse(storedBuyNow);
        if (parsedBuyNow && typeof parsedBuyNow === "object" && parsedBuyNow.id) {
          setBuyNowItem(parsedBuyNow);
        }
      }
    } catch {
      // ignore JSON errors
    }
    setIsLoaded(true);
  }, []);

  // Sync to localStorage on update (only after initial load)
  React.useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, isLoaded]);

  const addItem = React.useCallback(
    (
      item: Omit<CartItemState, "quantity">,
      quantity = 1,
      options?: { openCart?: boolean },
    ) => {
      if (item.maxStock <= 0 || quantity <= 0) return;
      setItems((prev) => {
        const existingIndex = prev.findIndex((i) => i.id === item.id);
        if (existingIndex > -1) {
          const updated = [...prev];
          const curr = updated[existingIndex]!;
          const newQty = Math.min(curr.quantity + quantity, item.maxStock);
          updated[existingIndex] = { ...curr, quantity: newQty };
          return updated;
        }
        return [...prev, { ...item, quantity: Math.min(quantity, item.maxStock) }];
      });
      if (options?.openCart) {
        setIsCartOpen(true);
      }
    },
    [],
  );

  const startBuyNow = React.useCallback(
    (item: Omit<CartItemState, "quantity">, quantity = 1) => {
      if (item.maxStock <= 0 || quantity <= 0) return;
      const nextItem: CartItemState = {
        ...item,
        quantity: Math.min(quantity, item.maxStock),
      };
      setBuyNowItem(nextItem);
      try {
        sessionStorage.setItem(BUY_NOW_STORAGE_KEY, JSON.stringify(nextItem));
      } catch {
        // ignore storage errors
      }
    },
    [],
  );

  const clearBuyNow = React.useCallback(() => {
    setBuyNowItem(null);
    try {
      sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const updateQuantity = React.useCallback((variantId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.id !== variantId);
      }
      return prev.map((item) => {
        if (item.id === variantId) {
          return { ...item, quantity: Math.min(quantity, item.maxStock) };
        }
        return item;
      });
    });
  }, []);

  const removeItem = React.useCallback((variantId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== variantId));
  }, []);

  const clearCart = React.useCallback(() => {
    setItems([]);
  }, []);

  const totalQuantity = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotalPaise = items.reduce((acc, i) => acc + i.pricePaise * i.quantity, 0);
  const gstPaise = items.reduce(
    (acc, i) => acc + Math.round(i.pricePaise * i.quantity * ((i.gstRate ?? 5) / 100)),
    0,
  );
  const totalMrpPaise = items.reduce((acc, i) => acc + i.mrpPaise * i.quantity, 0);
  const savingsPaise = Math.max(0, totalMrpPaise - subtotalPaise);

  return (
    <CartContext.Provider
      value={{
        items,
        totalQuantity,
        subtotalPaise,
        gstPaise,
        savingsPaise,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        buyNowItem,
        startBuyNow,
        clearBuyNow,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = React.useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
