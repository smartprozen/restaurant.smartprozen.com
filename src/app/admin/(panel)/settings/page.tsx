import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { saveSettings } from '@/app/admin/actions';
import { getSettings } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Settings' };

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const scope = await getAdminScope();
  const settings = getSettings(scope.tenantId);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Configuration</span>
          <h1>Settings</h1>
          <p>Restaurant details, ordering rules and storefront text.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Settings saved.
        </div>
      ) : null}

      <form action={saveSettings} className="settings-form">
        <section className="card">
          <div className="card-head">
            <h2>Storefront text</h2>
          </div>
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="set-name">Restaurant name</label>
              <input id="set-name" name="restaurant_name" type="text" required maxLength={80} defaultValue={settings.restaurant_name} />
            </div>
            <div className="admin-field">
              <label htmlFor="set-tagline">Tagline</label>
              <input id="set-tagline" name="tagline" type="text" maxLength={120} defaultValue={settings.tagline} />
            </div>
          </div>
          <div className="admin-field">
            <label htmlFor="set-hero-title">Hero title</label>
            <input id="set-hero-title" name="hero_title" type="text" maxLength={120} defaultValue={settings.hero_title} />
            <small className="field-note">Use a full stop to split the title on two lines.</small>
          </div>
          <div className="admin-field">
            <label htmlFor="set-hero-sub">Hero subtitle</label>
            <textarea id="set-hero-sub" name="hero_subtitle" rows={2} maxLength={400} defaultValue={settings.hero_subtitle} />
          </div>
          <div className="admin-field">
            <label htmlFor="set-about">About the restaurant</label>
            <textarea id="set-about" name="about" rows={3} maxLength={1200} defaultValue={settings.about} />
          </div>
          <div className="admin-field">
            <label htmlFor="set-announce">Announcement bar</label>
            <input id="set-announce" name="announcement" type="text" maxLength={160} defaultValue={settings.announcement} placeholder="Leave empty to hide the bar" />
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Contact and location</h2>
          </div>
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="set-phone">Phone</label>
              <input id="set-phone" name="phone" type="text" maxLength={40} defaultValue={settings.phone} />
            </div>
            <div className="admin-field">
              <label htmlFor="set-email">Email</label>
              <input id="set-email" name="email" type="email" maxLength={120} defaultValue={settings.email} />
            </div>
          </div>
          <div className="admin-field">
            <label htmlFor="set-address">Address</label>
            <input id="set-address" name="address" type="text" maxLength={200} defaultValue={settings.address} />
          </div>
          <div className="admin-field">
            <label htmlFor="set-hours">Opening hours</label>
            <input id="set-hours" name="opening_hours" type="text" maxLength={120} defaultValue={settings.opening_hours} />
          </div>
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="set-facebook">Facebook link</label>
              <input id="set-facebook" name="facebook" type="url" maxLength={300} defaultValue={settings.facebook} />
            </div>
            <div className="admin-field">
              <label htmlFor="set-instagram">Instagram link</label>
              <input id="set-instagram" name="instagram" type="url" maxLength={300} defaultValue={settings.instagram} />
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Online ordering</h2>
          </div>
          <div className="form-grid form-grid--3">
            <div className="admin-field">
              <label htmlFor="set-fee">Delivery fee (৳)</label>
              <input id="set-fee" name="delivery_fee" type="number" min="0" step="0.01" defaultValue={settings.delivery_fee} />
            </div>
            <div className="admin-field">
              <label htmlFor="set-free">Free delivery over (৳)</label>
              <input id="set-free" name="free_delivery_over" type="number" min="0" step="0.01" defaultValue={settings.free_delivery_over} />
              <small className="field-note">Set 0 for no free delivery.</small>
            </div>
            <div className="admin-field">
              <label htmlFor="set-min">Minimum order (৳)</label>
              <input id="set-min" name="min_order" type="number" min="0" step="0.01" defaultValue={settings.min_order} />
              <small className="field-note">Set 0 for no minimum.</small>
            </div>
          </div>
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="set-open">Restaurant status</label>
              <select id="set-open" name="is_open" defaultValue={settings.is_open}>
                <option value="1">Open</option>
                <option value="0">Closed</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="set-ordering">Online ordering</label>
              <select id="set-ordering" name="online_ordering" defaultValue={settings.online_ordering}>
                <option value="1">Accepting orders</option>
                <option value="0">Paused</option>
              </select>
            </div>
          </div>
          <div className="admin-field">
            <label htmlFor="set-mode">Storefront mode</label>
            <select id="set-mode" name="storefront_mode" defaultValue={settings.storefront_mode}>
              <option value="transactional">Transactional (accept orders)</option>
              <option value="showcase">Showcase (menu only, no checkout)</option>
            </select>
          </div>
          <p className="field-note">When the restaurant is closed or ordering is paused, customers cannot place new orders.</p>
        </section>

        <div className="settings-actions">
          <button type="submit" className="abtn abtn--primary">
            Save settings
          </button>
        </div>
      </form>
    </>
  );
}
