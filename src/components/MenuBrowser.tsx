'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AddToCartButton } from './AddToCartButton';
import { formatMoney } from '@/lib/format';
import type { Category, MenuItem } from '@/lib/types';

export function MenuBrowser({
  items,
  categories,
  initialCategory = 'all',
}: {
  items: MenuItem[];
  categories: Category[];
  initialCategory?: string;
}) {
  const knownSlug = categories.some((category) => category.slug === initialCategory);
  const [active, setActive] = useState(knownSlug ? initialCategory : 'all');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      if (active !== 'all' && item.categorySlug !== active) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        item.categoryName.toLowerCase().includes(term)
      );
    });
  }, [items, active, query]);

  const tabs = [{ slug: 'all', name: 'All dishes', icon: '\u2728' }, ...categories];

  return (
    <div className="menu-browser">
      <div className="menu-tools">
        <div className="menu-tabs" role="tablist" aria-label="Menu categories">
          {tabs.map((tab) => (
            <button
              key={tab.slug}
              type="button"
              role="tab"
              aria-selected={active === tab.slug}
              className={`menu-tab ${active === tab.slug ? 'is-active' : ''}`}
              onClick={() => setActive(tab.slug)}
            >
              <span aria-hidden="true">{tab.icon}</span> {tab.name}
            </button>
          ))}
        </div>
        <label className="menu-search">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search dishes…"
            aria-label="Search dishes"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="menu-empty">
          <span>\ud83c\udf7d\ufe0f</span>
          <h3>No dishes found</h3>
          <p>Try another category or search word.</p>
        </div>
      ) : (
        <div className="menu-grid">
          {visible.map((item) => (
            <article key={item.id} className={`dish-card ${item.available ? '' : 'is-soldout'}`}>
              <div className="dish-card__art">
                <span aria-hidden="true">{item.image}</span>
                {item.badge ? <em className="dish-badge">{item.badge}</em> : null}
              </div>
              <div className="dish-card__body">
                <div className="dish-card__top">
                  <h3>{item.name}</h3>
                  <strong className="dish-price">{formatMoney(item.price)}</strong>
                </div>
                <p>{item.description}</p>
                <div className="dish-card__foot">
                  <span className="dish-meta">
                    {item.isVeg ? <i className="veg-dot" title="Vegetarian" /> : null}
                    {item.categoryName}
                  </span>
                  <AddToCartButton item={item} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
