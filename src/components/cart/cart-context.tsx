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
  imageUrl: string;
  quantity: number;
  maxStock: number;
};

type CartContextType = {
  items: CartItemState[];
  totalQuantity: number;
  subtotalPaise: number;
  savingsPaise: number;
  addItem: (item: Omit<CartItemState, "quantity">, quantity?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
};

const CartContext = React.createContext<CartContextType | null>(null);

const STORAGE_KEY = "gm_store_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItemState[]>([]);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [isCartOpen, setIsCartOpen] = React.useState(false);

  // Initialize from localStorage after client hydration
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setItems(parsed);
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
    (item: Omit<CartItemState, "quantity">, quantity = 1) => {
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
      setIsCartOpen(true);
    },
    [],
  );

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
  const totalMrpPaise = items.reduce((acc, i) => acc + i.mrpPaise * i.quantity, 0);
  const savingsPaise = Math.max(0, totalMrpPaise - subtotalPaise);

  return (
    <CartContext.Provider
      value={{
        items,
        totalQuantity,
        subtotalPaise,
        savingsPaise,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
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
