import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { savePurchase } from '@/app/admin/actions';
import { formatMoney, formatQty, todayIso } from '@/lib/format';
import { getInventory, getPurchases, getSuppliers } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Purchases' };

export default async function AdminPurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  const purchases = getPurchases(scope.tenantId, scope.branchId);
  const suppliers = getSuppliers(scope.tenantId);
  const inventory = getInventory(scope.tenantId, scope.branchId);

  const monthPrefix = todayIso().slice(0, 7);
  const monthTotal = purchases
    .filter((purchase) => purchase.purchaseDate.startsWith(monthPrefix))
    .reduce((sum, purchase) => sum + purchase.total, 0);
  const unpaid = purchases.filter((purchase) => !purchase.paid).reduce((sum, purchase) => sum + purchase.total, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · Buying</span>
          <h1>Purchases</h1>
          <p>Record stock purchases. Each purchase adds stock and updates the unit cost.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Purchase recorded and stock updated.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Purchases this month</small>
          <strong>{formatMoney(monthTotal)}</strong>
          <em>{monthPrefix}</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Total purchases</small>
          <strong>{purchases.length}</strong>
          <em>Recorded entries</em>
        </div>
        <div className={`stat-card ${unpaid > 0 ? 'stat-card--red' : 'stat-card--green'}`}>
          <small>Unpaid amount</small>
          <strong>{formatMoney(unpaid)}</strong>
          <em>{unpaid > 0 ? 'Settle with suppliers' : 'All settled'}</em>
        </div>
      </div>

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Purchase history</h2>
            <span className="card-count">{purchases.length}</span>
          </div>
          {purchases.length === 0 ? (
            <div className="empty">
              <p>No purchases recorded yet.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Unit cost</th>
                    <th>Total</th>
                    <th>Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((purchase) => (
                    <tr key={purchase.id}>
                      <td>{purchase.purchaseDate}</td>
                      <td>{purchase.supplierName}</td>
                      <td>
                        {purchase.itemName}
                        {purchase.note ? <small>{purchase.note}</small> : null}
                      </td>
                      <td>{formatQty(purchase.quantity)}</td>
                      <td>{formatMoney(purchase.unitCost)}</td>
                      <td>
                        <strong>{formatMoney(purchase.total)}</strong>
                      </td>
                      <td>
                        <span className={`stock-badge ${purchase.paid ? 'stock-badge--ok' : 'stock-badge--low'}`}>
                          {purchase.paid ? 'Paid' : 'Due'}
                        </span>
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
            <h2>Record a purchase</h2>
          </div>
          {inventory.length === 0 ? (
            <div className="empty">
              <p>Add stock items in Inventory first, then record purchases here.</p>
            </div>
          ) : (
            <form action={savePurchase} className="admin-form">
              <div className="admin-field">
                <label htmlFor="pur-supplier">Supplier</label>
                <select id="pur-supplier" name="supplierId" defaultValue={suppliers[0]?.id ?? 0}>
                  <option value={0}>General / no supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-field">
                <label htmlFor="pur-item">Stock item</label>
                <select id="pur-item" name="inventoryItemId" required defaultValue={inventory[0]?.id ?? ''}>
                  {inventory.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({formatQty(item.stockQty)} {item.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-grid form-grid--3">
                <div className="admin-field">
                  <label htmlFor="pur-qty">Quantity</label>
                  <input id="pur-qty" name="quantity" type="number" min="0.01" step="any" required placeholder="10" />
                </div>
                <div className="admin-field">
                  <label htmlFor="pur-cost">Unit cost (৳)</label>
                  <input id="pur-cost" name="unitCost" type="number" min="0" step="0.01" required placeholder="420" />
                </div>
                <div className="admin-field">
                  <label htmlFor="pur-date">Date</label>
                  <input id="pur-date" name="purchaseDate" type="date" required defaultValue={todayIso()} />
                </div>
              </div>
              <div className="admin-field">
                <label htmlFor="pur-note">Note</label>
                <input id="pur-note" name="note" type="text" maxLength={200} placeholder="Invoice number, delivery note" />
              </div>
              <div className="check-row">
                <label>
                  <input type="checkbox" name="paid" defaultChecked /> Paid in full
                </label>
              </div>
              <button type="submit" className="abtn abtn--primary abtn--block">
                Record purchase
              </button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
