import Link from 'next/link';
import { ArrowRight, Bike, Clock, Flame, Leaf, ShieldCheck, Star } from 'lucide-react';
import { AddToCartButton } from '@/components/AddToCartButton';
import { formatMoney } from '@/lib/format';
import { getCategories, getFeaturedItems, getMenuItems, getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export default async function HomePage() {
  const scope = await getStoreScope();
  const tenantId = scope?.tenantId ?? 1;
  const settings = getSettings(tenantId);
  const showcase = settings.storefront_mode === 'showcase';
  const featured = getFeaturedItems(tenantId, 6);
  const categories = getCategories(tenantId, true);
  const allItems = getMenuItems(tenantId, { activeOnly: true });
  const welcomeDish = featured[0];
  const deliveryFee = Number(settings.delivery_fee) || 0;
  const freeOver = Number(settings.free_delivery_over) || 0;

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <span className="hero__eyebrow">
              <Flame size={15} /> {settings.tagline}
            </span>
            <h1>
              {settings.hero_title.split('.').filter(Boolean).map((part, index) => (
                <span key={index}>
                  {part.trim()}
                  {index === 0 ? '.' : ''}
                  {index === 0 ? <br /> : null}
                </span>
              ))}
            </h1>
            <p>{settings.hero_subtitle}</p>
            <div className="hero__actions">
              <Link href={showcase ? '/menu' : '/checkout'} className="btn btn--primary btn--lg">
                {showcase ? 'Explore menu' : 'Order online'} <ArrowRight size={18} />
              </Link>
              <Link href={showcase ? '/reserve' : '/menu'} className="btn btn--ghost btn--lg">
                {showcase ? 'Reserve a table' : 'Explore menu'}
              </Link>
              {showcase ? <span className="dish-badge">Showcase mode</span> : null}
            </div>
            <div className="hero__stats">
              <div>
                <strong>30 min</strong>
                <span>Average delivery</span>
              </div>
              <div>
                <strong>
                  {deliveryFee === 0 ? 'Free' : formatMoney(deliveryFee)}
                </strong>
                <span>{freeOver > 0 ? `Free over ${formatMoney(freeOver)}` : 'Delivery charge'}</span>
              </div>
              <div>
                <strong>4.8 ★</strong>
                <span>Loved by customers</span>
              </div>
            </div>
          </div>

          <div className="hero__visual">
            <div className="hero__frame">
              <img src="/hero.jpg" alt="Fresh dishes from our kitchen" />
            </div>
            {welcomeDish ? (
              <div className="hero__float hero__float--top">
                <span className="hero__float-art" aria-hidden="true">
                  {welcomeDish.image}
                </span>
                <div>
                  <small>Chef&apos;s pick</small>
                  <strong>{welcomeDish.name}</strong>
                </div>
              </div>
            ) : null}
            <div className="hero__float hero__float--bottom">
              <span className="hero__float-icon">
                <Bike size={20} />
              </span>
              <div>
                <small>Hot and fresh</small>
                <strong>Delivered to your door</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {categories.length > 0 ? (
        <section className="section section--tight">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">What are you craving?</span>
                <h2>Browse by category</h2>
              </div>
              <Link href="/menu" className="text-link">
                See full menu <ArrowRight size={15} />
              </Link>
            </div>
            <div className="category-strip">
              {categories.map((category) => (
                <Link key={category.id} href={`/menu?category=${category.slug}`} className="category-card">
                  <span className="category-card__icon" aria-hidden="true">
                    {category.icon}
                  </span>
                  <strong>{category.name}</strong>
                  <small>{category.description}</small>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {featured.length > 0 ? (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">Guest favourites</span>
                <h2>Chef&apos;s picks</h2>
              </div>
              <Link href="/menu" className="text-link">
                View all dishes <ArrowRight size={15} />
              </Link>
            </div>
            <div className="menu-grid">
              {featured.map((item) => (
                <article key={item.id} className="dish-card">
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
          </div>
        </section>
      ) : null}

      <section className="section section--tint">
        <div className="container">
          <div className="feature-grid">
            <div className="feature-card">
              <span>
                <Flame size={22} />
              </span>
              <h3>Cooked to order</h3>
              <p>Every dish is prepared fresh when you order. Nothing sits under a lamp.</p>
            </div>
            <div className="feature-card">
              <span>
                <Bike size={22} />
              </span>
              <h3>Fast delivery</h3>
              <p>Hot food at your door in about 30 minutes across Chattogram city.</p>
            </div>
            <div className="feature-card">
              <span>
                <Leaf size={22} />
              </span>
              <h3>Fresh ingredients</h3>
              <p>Local vegetables, quality meat and spices ground in our own kitchen.</p>
            </div>
            <div className="feature-card">
              <span>
                <ShieldCheck size={22} />
              </span>
              <h3>Easy payment</h3>
              <p>Pay with cash on delivery, bKash or Nagad. No hidden charges.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container about-band">
          <div className="about-band__copy">
            <span className="eyebrow">Our story</span>
            <h2>{settings.restaurant_name}</h2>
            <p>{settings.about}</p>
            <div className="about-band__facts">
              <div>
                <Clock size={18} />
                <div>
                  <small>Open hours</small>
                  <strong>{settings.opening_hours}</strong>
                </div>
              </div>
              <div>
                <Star size={18} />
                <div>
                  <small>Menu</small>
                  <strong>{allItems.length} dishes across {categories.length} categories</strong>
                </div>
              </div>
            </div>
          </div>
          <div className="cta-card">
            <span className="eyebrow">Hungry?</span>
            <h3>Your next favourite meal is on the menu.</h3>
            <p>Order online for delivery, pickup or dine in. We will take care of the rest.</p>
            <Link href={showcase ? '/menu' : '/checkout'} className="btn btn--primary btn--lg">
              {showcase ? 'View the menu' : 'Start your order'} <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
