'use client';

import { useEffect, useState } from 'react';
import { updateOrderStatus } from '@/app/admin/actions';
import { formatTime, orderTypeLabel, statusLabel } from '@/lib/format';

type KdsOrder = {
  id: number;
  order_number: string;
  customer_name: string;
  order_type: string;
  table_number: string;
  status: string;
  note: string;
  created_at: string;
  channel: string;
  items: Array<{ name: string; quantity: number; image: string }>;
};

const COLUMNS = [
  { status: 'pending', label: 'New', next: 'confirmed', action: 'Accept' },
  { status: 'confirmed', label: 'Queued', next: 'preparing', action: 'Start cooking' },
  { status: 'preparing', label: 'Cooking', next: 'ready', action: 'Mark ready' },
  { status: 'ready', label: 'Ready', next: 'completed', action: 'Complete' },
];

export function KdsBoard({ branchId }: { branchId: number }) {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [connected, setConnected] = useState(false);
  const [updatedAt, setUpdatedAt] = useState('');

  useEffect(() => {
    const source = new EventSource(`/api/kds/stream?branchId=${branchId}`);
    source.addEventListener('hello', () => setConnected(true));
    source.addEventListener('kds', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { orders: KdsOrder[]; at: string };
        setOrders(data.orders);
        setUpdatedAt(data.at);
        setConnected(true);
      } catch {
        // ignore bad frame
      }
    });
    source.onerror = () => setConnected(false);
    return () => source.close();
  }, [branchId]);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Station display · live stream</span>
          <h1>Kitchen Display</h1>
          <p>This screen updates from the tenant and branch scoped stream.</p>
        </div>
        <div className="page-head__actions">
          <span className={`abtn abtn--sm ${connected ? 'abtn--ghost' : 'abtn--primary'}`}>
            {connected ? 'Live' : 'Connecting…'}
          </span>
        </div>
      </div>

      <div className="stat-grid stat-grid--3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
        {COLUMNS.map((column) => {
          const columnOrders = orders.filter((order) => order.status === column.status);
          return (
            <section key={column.status} className="card">
              <div className="card-head">
                <h2>
                  {column.label} <span className="card-count">{columnOrders.length}</span>
                </h2>
              </div>
              {columnOrders.length === 0 ? (
                <div className="empty">
                  <p>No tickets.</p>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {columnOrders.map((order) => (
                    <article key={order.id} className="card" style={{ padding: 12 }}>
                      <div className="card-head" style={{ marginBottom: 6 }}>
                        <strong>{order.order_number}</strong>
                        <span className="status-pill">{formatTime(order.created_at)}</span>
                      </div>
                      <small>
                        {orderTypeLabel(order.order_type)}
                        {order.table_number ? ` · Table ${order.table_number}` : ''} · {order.customer_name}
                        {order.channel === 'pos' ? ' · POS' : ''}
                      </small>
                      <ul className="order-items" style={{ margin: '8px 0' }}>
                        {order.items.map((item, index) => (
                          <li key={index}>
                            <span className="order-items__name">
                              {item.image} {item.name} <em>× {item.quantity}</em>
                            </span>
                          </li>
                        ))}
                      </ul>
                      {order.note ? <p className="order-note">{order.note}</p> : null}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        <form action={updateOrderStatus.bind(null, order.id)}>
                          <input type="hidden" name="status" value={column.next} />
                          <input type="hidden" name="redirectTo" value="/admin/kds" />
                          <button type="submit" className="abtn abtn--primary abtn--sm">
                            {column.action}
                          </button>
                        </form>
                        <form action={updateOrderStatus.bind(null, order.id)}>
                          <input type="hidden" name="status" value="cancelled" />
                          <input type="hidden" name="redirectTo" value="/admin/kds" />
                          <button type="submit" className="abtn abtn--ghost abtn--sm">
                            Void
                          </button>
                        </form>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {updatedAt ? <p className="card-note">Last update: {new Date(updatedAt).toLocaleTimeString()} · {statusLabel('preparing')} tickets refresh every 3 seconds.</p> : null}
    </>
  );
}
