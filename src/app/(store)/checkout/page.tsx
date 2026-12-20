import type { Metadata } from 'next';
import { CheckoutClient } from '@/components/CheckoutClient';
import { getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
};

export default async function CheckoutPage() {
  const scope = await getStoreScope();
  const settings = getSettings(scope?.tenantId ?? 1);
  const orderingClosed = scope ? scope.tenant.status === 'suspended' : true;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Almost done</span>
          <h1>Checkout</h1>
          <p>Tell us where to send your order and how you want to pay.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container">
          <CheckoutClient
            settings={{
              deliveryFee: Number(settings.delivery_fee) || 0,
              freeDeliveryOver: Number(settings.free_delivery_over) || 0,
              minOrder: Number(settings.min_order) || 0,
              onlineOrdering: !orderingClosed && settings.online_ordering !== '0' && settings.is_open !== '0' && settings.storefront_mode !== 'showcase',
              phone: settings.phone,
              showcase: settings.storefront_mode === 'showcase',
            }}
          />
        </div>
      </section>
    </>
  );
}
