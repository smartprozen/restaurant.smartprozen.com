'use client';

import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useCart } from './CartProvider';
import type { MenuItem } from '@/lib/types';

export function AddToCartButton({ item, block = false }: { item: MenuItem; block?: boolean }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd() {
    cart.add({ id: item.id, name: item.name, price: item.price, image: item.image });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  if (!item.available) {
    return (
      <button type="button" className={`add-btn ${block ? 'add-btn--block' : ''}`} disabled>
        Sold out
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`add-btn ${added ? 'is-added' : ''} ${block ? 'add-btn--block' : ''}`}
      onClick={handleAdd}
      aria-label={`Add ${item.name} to cart`}
    >
      {added ? (
        <>
          <Check size={16} /> Added
        </>
      ) : (
        <>
          <Plus size={16} /> Add
        </>
      )}
    </button>
  );
}
