'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Minus, Plus, RefreshCw, ShoppingBag, Wifi, WifiOff } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import type { MenuItem } from '@/lib/types';

type CartLine = { id: number; name: string; price: number; qty: number };
type QueuedOrder = Record<string, unknown> & { idempotencyKey: string };

const DB_NAME = 'spos-pos';
const STORE = 'queue';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: 'idempotencyKey' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function queueOrder(order: QueuedOrder): Promise<void> {
  const database = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(order);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  database.close();
}

async function readQueue(): Promise<QueuedOrder[]> {
  try {
    const database = await openDb();
    const rows = await new Promise<QueuedOrder[]>((resolve, reject) => {
      const tx = database.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as QueuedOrder[]);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return rows;
  } catch {
    return [];
  }
}

async function clearQueued(keys: string[]): Promise<void> {
  const database = await openDb();
  await new Promise<void>((resolve) => {
    const tx = database.transaction(STORE, 'readwrite');
    for (const key of keys) tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
  });
  database.close();
}

function newKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PosTerminal({ items, branchId }: { items: MenuItem[]; branchId: number }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const refreshPending = useCallback(async () => {
    setPending((await readQueue()).length);
  }, []);

  const flushQueue = useCallback(async () => {
    const queued = await readQueue();
    if (queued.length === 0) return;
    try {
      const response = await fetch('/api/pos/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-branch-id': String(branchId) },
        body: JSON.stringify({ orders: queued }),
      });
      const payload = (await response.json()) as { ok?: boolean; results?: Array<{ idempotencyKey: string; ok: boolean }> };
      if (response.ok && payload.ok && payload.results) {
        const done = payload.results.filter((r) => r.ok).map((r) => r.idempotencyKey);
        await clearQueued(done);
        setMessage(`${done.length} offline order(s) synced.`);
      }
    } catch {
      // still offline
    }
    refreshPending();
  }, [branchId, refreshPending]);

  useEffect(() => {
    setOnline(navigator.onLine);
    refreshPending();
    void flushQueue();
    const goOnline = () => {
      setOnline(true);
      void flushQueue();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [flushQueue, refreshPending]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => item.name.toLowerCase().includes(term) || item.categoryName.toLowerCase().includes(term));
  }, [items, search]);

  const subtotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);

  function addItem(item: MenuItem) {
    setCart((prev) => {
      const existing = prev.find((line) => line.id === item.id);
      if (existing) return prev.map((line) => (line.id === item.id ? { ...line, qty: line.qty + 1 } : line));
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  }

  function changeQty(id: number, delta: number) {
    setCart((prev) => prev.map((line) => (line.id === id ? { ...line, qty: line.qty + delta } : line)).filter((line) => line.qty > 0));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (cart.length === 0) {
      setError('Add items to the ticket first.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const orderType = String(form.get('orderType') || 'pickup');
    const payload: QueuedOrder = {
      idempotencyKey: newKey(),
      customerName: String(form.get('customerName') || 'Walk-in customer').trim() || 'Walk-in customer',
      customerPhone: String(form.get('customerPhone') || '01700000000').trim() || '01700000000',
      orderType,
      tableNumber: String(form.get('tableNumber') || ''),
      address: String(form.get('address') || ''),
      note: String(form.get('note') || ''),
      paymentMethod: String(form.get('paymentMethod') || 'cash'),
      paymentRef: 'POS-' + Date.now(),
      channel: 'pos',
      items: cart.map((line) => ({ id: line.id, qty: line.qty })),
    };

    setBusy(true);
    try {
      const response = await fetch('/api/pos/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-branch-id': String(branchId) },
        body: JSON.stringify({ orders: [payload] }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        results?: Array<{ ok: boolean; orderNumber?: string; error?: string }>;
      };
      const first = result.results?.[0];
      if (!response.ok || !result.ok || !first?.ok) {
        setError(first?.error || 'Order could not be saved.');
      } else {
        setMessage(`Order ${first.orderNumber ?? ''} saved.`);
        setCart([]);
      }
    } catch {
      await queueOrder(payload);
      setMessage('Saved offline. It will sync when the connection returns.');
      setCart([]);
      await refreshPending();
    }
    setBusy(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Omnichannel counter</span>
          <h1>POS Terminal</h1>
          <p>Take walk-in, parcel and dine-in orders. Offline tickets are kept in IndexedDB and replayed safely.</p>
        </div>
        <div className="page-head__actions">
          <span className={`abtn abtn--sm ${online ? 'abtn--ghost' : 'abtn--primary'}`}>
            {online ? <Wifi size={14} /> : <WifiOff size={14} />} {online ? 'Online' : 'Offline'}
          </span>
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => void flushQueue()}>
            <RefreshCw size={14} /> Sync ({pending})
          </button>
        </div>
      </div>

      {message ? <div className="flash flash--ok">{message}</div> : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Menu</h2>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search dish"
              aria-label="Search dish"
            />
          </div>
          <div className="menu-grid">
            {visible.map((item) => (
              <button key={item.id} type="button" className="dish-card" onClick={() => addItem(item)} style={{ textAlign: 'left', cursor: 'pointer' }}>
                <div className="dish-card__body">
                  <div className="dish-card__top">
                    <h3>
                      {item.image} {item.name}
                    </h3>
                  </div>
                  <strong className="dish-price">{formatMoney(item.price)}</strong>
                  <small>{item.categoryName}</small>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>
              <ShoppingBag size={16} /> Current ticket
            </h2>
            <span className="card-count">{cart.reduce((sum, line) => sum + line.qty, 0)} pcs</span>
          </div>
          {cart.length === 0 ? (
            <div className="empty">
              <p>Tap a dish to add it to the ticket.</p>
            </div>
          ) : (
            <ul className="mini-list">
              {cart.map((line) => (
                <li key={line.id}>
                  <div>
                    <strong>{line.name}</strong>
                    <small>{formatMoney(line.price)} each</small>
                  </div>
                  <div className="mini-list__right" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => changeQty(line.id, -1)} aria-label="Remove one">
                      <Minus size={13} />
                    </button>
                    <strong>{line.qty}</strong>
                    <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => changeQty(line.id, 1)} aria-label="Add one">
                      <Plus size={13} />
                    </button>
                    <strong>{formatMoney(line.price * line.qty)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <dl className="cart-totals">
            <div className="cart-totals__grand">
              <dt>Subtotal</dt>
              <dd>{formatMoney(subtotal)}</dd>
            </div>
          </dl>

          <form onSubmit={submit} className="admin-form" style={{ display: 'grid', gap: 10 }}>
            <div className="admin-field">
              <label htmlFor="pos-type">Order type</label>
              <select id="pos-type" name="orderType" defaultValue="pickup">
                <option value="pickup">Parcel / Pickup</option>
                <option value="dine_in">Dine-in</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="pos-name">Customer name</label>
              <input id="pos-name" name="customerName" type="text" defaultValue="Walk-in customer" />
            </div>
            <div className="admin-field">
              <label htmlFor="pos-phone">Phone</label>
              <input id="pos-phone" name="customerPhone" type="tel" defaultValue="01700000000" />
            </div>
            <div className="admin-field">
              <label htmlFor="pos-table">Table number (dine-in)</label>
              <input id="pos-table" name="tableNumber" type="text" defaultValue="" />
            </div>
            <div className="admin-field">
              <label htmlFor="pos-address">Address (delivery)</label>
              <input id="pos-address" name="address" type="text" defaultValue="" />
            </div>
            <div className="admin-field">
              <label htmlFor="pos-payment">Payment</label>
              <select id="pos-payment" name="paymentMethod" defaultValue="cash">
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="pos-note">Kitchen note</label>
              <input id="pos-note" name="note" type="text" defaultValue="" />
            </div>
            <button type="submit" className="abtn abtn--primary abtn--block" disabled={busy}>
              {busy ? 'Saving…' : `Charge ${formatMoney(subtotal)}`}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
