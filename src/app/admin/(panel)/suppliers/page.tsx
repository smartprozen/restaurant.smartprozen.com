import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Mail, MapPin, Phone, Truck, UserRound } from 'lucide-react';
import { deleteSupplier, saveSupplier } from '@/app/admin/actions';
import { getSuppliers } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Suppliers' };

export default async function AdminSuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const { edit, saved, deleted, error } = await searchParams;
  const scope = await getAdminScope();
  const suppliers = getSuppliers(scope.tenantId);
  const editing = edit ? suppliers.find((supplier) => supplier.id === Number(edit)) : undefined;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · Vendors</span>
          <h1>Suppliers</h1>
          <p>Keep contact details for the vendors who supply your kitchen.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Supplier saved.
        </div>
      ) : null}
      {deleted ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Supplier deleted.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Supplier list</h2>
            <span className="card-count">{suppliers.length}</span>
          </div>
          {suppliers.length === 0 ? (
            <div className="empty">
              <p>No suppliers yet. Add the vendors you buy from.</p>
            </div>
          ) : (
            <div className="supplier-grid">
              {suppliers.map((supplier) => (
                <article key={supplier.id} className="supplier-card">
                  <div className="supplier-card__head">
                    <span className="supplier-card__icon">
                      <Truck size={18} />
                    </span>
                    <div>
                      <strong>{supplier.name}</strong>
                      {supplier.contactPerson ? <small>{supplier.contactPerson}</small> : null}
                    </div>
                  </div>
                  <ul className="supplier-meta">
                    {supplier.phone ? (
                      <li>
                        <Phone size={14} /> {supplier.phone}
                      </li>
                    ) : null}
                    {supplier.email ? (
                      <li>
                        <Mail size={14} /> {supplier.email}
                      </li>
                    ) : null}
                    {supplier.address ? (
                      <li>
                        <MapPin size={14} /> {supplier.address}
                      </li>
                    ) : null}
                  </ul>
                  {supplier.notes ? <p className="supplier-notes">{supplier.notes}</p> : null}
                  <div className="row-actions">
                    <Link href={`/admin/suppliers?edit=${supplier.id}`} className="abtn abtn--ghost abtn--sm">
                      Edit
                    </Link>
                    <form action={deleteSupplier.bind(null, supplier.id)}>
                      <button type="submit" className="abtn abtn--danger abtn--sm">
                        Delete
                      </button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>{editing ? 'Edit supplier' : 'Add supplier'}</h2>
            {editing ? (
              <Link href="/admin/suppliers" className="text-link">
                Cancel
              </Link>
            ) : null}
          </div>
          <form action={saveSupplier} className="admin-form">
            <input type="hidden" name="id" value={editing?.id ?? 0} />
            <div className="admin-field">
              <label htmlFor="sup-name">Company name</label>
              <input id="sup-name" name="name" type="text" required minLength={2} maxLength={100} defaultValue={editing?.name ?? ''} placeholder="Fresh Farm Foods" />
            </div>
            <div className="admin-field">
              <label htmlFor="sup-contact">Contact person</label>
              <div className="input-icon">
                <UserRound size={15} />
                <input id="sup-contact" name="contactPerson" type="text" maxLength={80} defaultValue={editing?.contactPerson ?? ''} />
              </div>
            </div>
            <div className="form-grid">
              <div className="admin-field">
                <label htmlFor="sup-phone">Phone</label>
                <div className="input-icon">
                  <Phone size={15} />
                  <input id="sup-phone" name="phone" type="text" maxLength={30} defaultValue={editing?.phone ?? ''} />
                </div>
              </div>
              <div className="admin-field">
                <label htmlFor="sup-email">Email</label>
                <div className="input-icon">
                  <Mail size={15} />
                  <input id="sup-email" name="email" type="email" maxLength={120} defaultValue={editing?.email ?? ''} />
                </div>
              </div>
            </div>
            <div className="admin-field">
              <label htmlFor="sup-address">Address</label>
              <input id="sup-address" name="address" type="text" maxLength={200} defaultValue={editing?.address ?? ''} />
            </div>
            <div className="admin-field">
              <label htmlFor="sup-notes">Notes</label>
              <textarea id="sup-notes" name="notes" rows={2} maxLength={400} defaultValue={editing?.notes ?? ''} placeholder="Delivery days, minimum order, payment terms" />
            </div>
            <button type="submit" className="abtn abtn--primary abtn--block">
              {editing ? 'Save supplier' : 'Add supplier'}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
