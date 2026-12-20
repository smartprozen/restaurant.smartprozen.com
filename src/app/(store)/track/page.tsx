import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertCircle, Search } from 'lucide-react';
import { getOrderByNumber } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Track order',
};

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order } = await searchParams;
  const query = (order || '').trim();
  const scope = await getStoreScope();
  const found = query ? getOrderByNumber(scope?.tenantId ?? 1, query) : null;

  if (found) redirect(`/order/${found.orderNumber}`);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Order status</span>
          <h1>Track your order</h1>
          <p>Enter the order number from your confirmation to see live updates.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container">
          <div className="track-card card">
            <form action="/track" method="get" className="track-form">
              <label className="field">
                <span>Order number</span>
                <div className="track-input">
                  <Search size={17} />
                  <input
                    type="text"
                    name="order"
                    defaultValue={query}
                    placeholder="For example: SP-261220-AB12"
                    required
                    autoFocus
                  />
                </div>
              </label>
              <button type="submit" className="btn btn--primary btn--lg">
                Track order
              </button>
            </form>

            {query && !found ? (
              <div className="alert alert--error" role="alert">
                <AlertCircle size={18} /> No order found with number “{query}”. Check the number and try again.
              </div>
            ) : null}

            <p className="track-help">
              Lost your order number? Call us at <Link href="/">the restaurant</Link> or place a new order from
              the <Link href="/menu">menu</Link>.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
