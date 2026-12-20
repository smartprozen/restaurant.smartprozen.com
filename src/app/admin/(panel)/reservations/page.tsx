import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { reservationStatus, saveReservation } from '@/app/admin/actions';
import { formatDateTime, formatMoney } from '@/lib/format';
import { getReservations, getTables } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reservations' };

const STATUSES = ['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'waitlist'];

export default async function AdminReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  requireFeature(scope, 'reservations');
  const reservations = getReservations(scope.tenantId, scope.branchId);
  const tables = getTables(scope.tenantId, scope.branchId);
  const tableName = new Map(tables.map((table) => [table.id, table.name]));
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = reservations.filter((r) => r.status !== 'completed' && r.status !== 'cancelled').length;
  const deposits = reservations
    .filter((r) => r.status !== 'cancelled')
    .reduce((sum, r) => sum + r.deposit, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Front of house</span>
          <h1>Reservations &amp; Waitlist</h1>
          <p>Booking calendar, deposits and waitlist in one list.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Reservation saved.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Upcoming / active</small>
          <strong>{upcoming}</strong>
          <em>Open bookings</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Total bookings</small>
          <strong>{reservations.length}</strong>
          <em>All time</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Deposits collected</small>
          <strong>{formatMoney(deposits)}</strong>
          <em>Excludes cancelled</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Booking list</h2>
        </div>
        {reservations.length === 0 ? (
          <div className="empty">
            <p>No reservations yet.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>When</th>
                  <th>Party</th>
                  <th>Table</th>
                  <th>Deposit</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {reservations.map((reservation) => (
                  <tr key={reservation.id}>
                    <td>
                      <strong>{reservation.customerName}</strong>
                      <small>{reservation.customerPhone}</small>
                    </td>
                    <td>{formatDateTime(reservation.reservedAt)}</td>
                    <td>{reservation.partySize}</td>
                    <td>{tableName.get(reservation.tableId) ?? 'Any'}</td>
                    <td>{formatMoney(reservation.deposit)}</td>
                    <td>
                      <span className="status-pill">{reservation.status}</span>
                    </td>
                    <td>
                      <form action={reservationStatus.bind(null, reservation.id)} style={{ display: 'flex', gap: 4 }}>
                        <select name="status" defaultValue={reservation.status} aria-label="Reservation status">
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="abtn abtn--ghost abtn--sm">
                          Save
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Add a reservation</h2>
        </div>
        <form action={saveReservation} className="admin-form">
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="res-name">Guest name</label>
              <input id="res-name" name="customerName" type="text" required />
            </div>
            <div className="admin-field">
              <label htmlFor="res-phone">Phone</label>
              <input id="res-phone" name="customerPhone" type="tel" />
            </div>
            <div className="admin-field">
              <label htmlFor="res-when">Date and time</label>
              <input id="res-when" name="reservedAt" type="datetime-local" defaultValue={`${today}T19:00`} required />
            </div>
            <div className="admin-field">
              <label htmlFor="res-party">Party size</label>
              <input id="res-party" name="partySize" type="number" min="1" max="60" defaultValue="2" />
            </div>
            <div className="admin-field">
              <label htmlFor="res-table">Table</label>
              <select id="res-table" name="tableId" defaultValue="0">
                <option value="0">Any table</option>
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.name} · {table.zone}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="res-deposit">Deposit</label>
              <input id="res-deposit" name="deposit" type="number" min="0" step="0.01" defaultValue="0" />
            </div>
            <div className="admin-field">
              <label htmlFor="res-status">Status</label>
              <select id="res-status" name="status" defaultValue="confirmed">
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="res-note">Note</label>
              <input id="res-note" name="note" type="text" />
            </div>
          </div>
          <button type="submit" className="abtn abtn--primary">
            Save reservation
          </button>
        </form>
      </section>
    </>
  );
}
