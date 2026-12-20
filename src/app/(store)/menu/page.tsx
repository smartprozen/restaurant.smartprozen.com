import type { Metadata } from 'next';
import { MenuBrowser } from '@/components/MenuBrowser';
import { getCategories, getMenuItems } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Menu',
};

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const scope = await getStoreScope();
  const tenantId = scope?.tenantId ?? 1;
  const items = getMenuItems(tenantId, { activeOnly: true });
  const categories = getCategories(tenantId, true);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Fresh from our kitchen</span>
          <h1>Our menu</h1>
          <p>Pick your favourites, add them to the cart and check out in a minute.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container">
          <MenuBrowser items={items} categories={categories} initialCategory={category || 'all'} />
        </div>
      </section>
    </>
  );
}
