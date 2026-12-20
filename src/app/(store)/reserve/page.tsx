import type { Metadata } from 'next';
import { CalendarClock, CheckCircle2, Clock, Users } from 'lucide-react';
import { getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reserve a table' };

export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string; error?: string; name?: string; when?: string }>;
}) {
  const { done, error, name, when } = await searchParams;
  const scope = await getStoreScope();
  const tenantId = scope?.tenantId ?? 1;
  const settings = getSettings(tenantId);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Book a table</span>
          <h1>Reserve at {settings.restaurant_name}</h1>
          <p>Tell us when you are coming and how many guests. We will confirm your table by phone.</p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="split">
            <div className="card">
              {done ? (
                <div className="alert" role="status">
                  <CheckCircle2 size={18} /> Thank you{name ? `, ${name}` : ''}. Your request for {when || 'your visit'} is
                  received. Our team will call you to confirm.
                </div>
              ) : null}
              {error ? (
                <div className="alert alert--error" role="alert">
                  {error}
                </div>
              ) : null}
              <form action="/api/reservations" method="post" className="admin-form" style={{ display: 'grid', gap: 12 }}>
                <div className="field">
                  <label htmlFor="r-name">Full name</label>
                  <input id="r-name" name="customerName" type="text" required minLength={2} maxLength={80} placeholder="Your name" />
                </div>
                <div className="field">
                  <label htmlFor="r-phone">Phone number</label>
                  <input id="r-phone" name="customerPhone" type="tel" required minLength={10} maxLength={20} placeholder="+880 17xx xxxxxx" />
                </div>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="r-when">Date and time</label>
                    <input id="r-when" name="reservedAt" type="datetime-local" required defaultValue={`${today}T19:00`} />
                  </div>
                  <div className="field">
                    <label htmlFor="r-party">Guests</label>
                    <input id="r-party" name="partySize" type="number" min="1" max="30" defaultValue="2" required />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="r-note">Special request (optional)</label>
                  <input id="r-note" name="note" type="text" maxLength={200} placeholder="Birthday, window seat, high chair" />
                </div>
                <input type="hidden" name="redirect" value="/reserve" />
                <button type="submit" className="btn btn--primary btn--lg">
                  Request a table
                </button>
              </form>
            </div>

            <aside className="card">
              <h2>
                <CalendarClock size={18} /> Visit details
              </h2>
              <ul className="detail-list">
                <li>
                  <span>
                    <Clock size={16} />
                  </span>
                  <div>
                    <small>Opening hours</small>
                    <strong>{settings.opening_hours}</strong>
                  </div>
                </li>
                <li>
                  <span>
                    <Users size={16} />
                  </span>
                  <div>
                    <small>Large groups</small>
                    <strong>Call {settings.phone} for parties over 10 guests.</strong>
                  </div>
                </li>
              </ul>
              <p className="card-note">{settings.address}</p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
