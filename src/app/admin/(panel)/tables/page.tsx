import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Plus } from 'lucide-react';
import { deleteTable, saveTable, updateTableStatus } from '@/app/admin/actions';
import { getTables } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tables' };

const STATUSES = ['free', 'occupied', 'reserved', 'cleaning'];

export default async function AdminTablesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  requireFeature(scope, 'tables');
  const tables = getTables(scope.tenantId, scope.branchId);
  const zones = [...new Set(tables.map((table) => table.zone))];

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Floor plan</span>
          <h1>Tables &amp; QR</h1>
          <p>Zone layout, table status and QR ordering links for dine-in guests.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Table saved.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      {tables.length === 0 ? (
        <div className="card empty">
          <p>No tables yet. Add your first table below.</p>
        </div>
      ) : (
        zones.map((zone) => (
          <section key={zone} className="card">
            <div className="card-head">
              <h2>{zone}</h2>
              <span className="card-count">{tables.filter((table) => table.zone === zone).length} tables</span>
            </div>
            <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
              {tables
                .filter((table) => table.zone === zone)
                .map((table) => (
                  <article key={table.id} className="card" style={{ padding: 14 }}>
                    <div className="card-head">
                      <strong>{table.name}</strong>
                      <span className="status-pill">{table.status}</span>
                    </div>
                    <small>{table.seats} seats</small>
                    <p className="card-note">
                      QR link: <Link href={`/qr/${table.qrToken}`} target="_blank">/qr/{table.qrToken}</Link>
                    </p>
                    <form action={updateTableStatus.bind(null, table.id)} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <select name="status" defaultValue={table.status} aria-label={`Status for ${table.name}`}>
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="abtn abtn--ghost abtn--sm">
                        Set
                      </button>
                    </form>
                    <form action={deleteTable.bind(null, table.id)} style={{ marginTop: 6 }}>
                      <button type="submit" className="abtn abtn--ghost abtn--sm">
                        Delete
                      </button>
                    </form>
                  </article>
                ))}
            </div>
          </section>
        ))
      )}

      <section className="card">
        <div className="card-head">
          <h2>
            <Plus size={16} /> Add a table
          </h2>
        </div>
        <form action={saveTable} className="admin-form">
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="table-name">Table name</label>
              <input id="table-name" name="name" type="text" required placeholder="T-01" />
            </div>
            <div className="admin-field">
              <label htmlFor="table-zone">Zone</label>
              <input id="table-zone" name="zone" type="text" defaultValue="Main Hall" />
            </div>
            <div className="admin-field">
              <label htmlFor="table-seats">Seats</label>
              <input id="table-seats" name="seats" type="number" min="1" max="40" defaultValue="4" />
            </div>
          </div>
          <button type="submit" className="abtn abtn--primary">
            Add table
          </button>
        </form>
      </section>
    </>
  );
}
