'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CartLine } from '@/lib/types';

const STORAGE_KEY = 'sp_restaurant_cart_v1';

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  ready: boolean;
  open: boolean;
  setOpen: (value: boolean) => void;
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  setQty: (id: number, quantity: number) => void;
  remove: (id: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(): CartLine[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is CartLine => {
        if (!entry || typeof entry !== 'object') return false;
        const line = entry as Partial<CartLine>;
        return typeof line.id === 'number' && typeof line.name === 'string' && typeof line.price === 'number';
      })
      .map((line) => ({
        id: line.id,
        name: line.name,
        price: line.price,
        image: line.image || '\ud83c\udf7d\ufe0f',
        quantity: Math.min(20, Math.max(1, Math.trunc(line.quantity || 1))),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setLines(readStoredCart());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage can be full or blocked; the cart still works for this page.
    }
  }, [lines, ready]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const add = useCallback((line: Omit<CartLine, 'quantity'>, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((entry) => entry.id === line.id);
      if (existing) {
        return current.map((entry) =>
          entry.id === line.id ? { ...entry, quantity: Math.min(20, entry.quantity + quantity) } : entry
        );
      }
      return [...current, { ...line, quantity: Math.min(20, Math.max(1, quantity)) }];
    });
  }, []);

  const setQty = useCallback((id: number, quantity: number) => {
    setLines((current) => {
      if (quantity <= 0) return current.filter((entry) => entry.id !== id);
      return current.map((entry) => (entry.id === id ? { ...entry, quantity: Math.min(20, quantity) } : entry));
    });
  }, []);

  const remove = useCallback((id: number) => {
    setLines((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    return { lines, count, subtotal, ready, open, setOpen, add, setQty, remove, clear };
  }, [lines, ready, open, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
