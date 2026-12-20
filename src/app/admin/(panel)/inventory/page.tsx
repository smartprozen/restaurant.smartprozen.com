import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Pencil } from 'lucide-react';
import { adjustStock, deleteInventoryItem, saveInventoryItem } from '@/app/admin/actions';
import { formatDateTime, formatMoney, formatQty } from '@/lib/format';
import { getInventory, getInventoryTransactions } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Inventory' };

const TX_LABELS: Record<string, string> = {
  purchase: 'Purchase',
  restock: 'Stock added',
  usage: 'Stock used',
  waste: 'Waste',
  adjustment: 'Adjustment',
};

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const { edit, saved, deleted, error } = await searchParams;
  const scope = await getAdminScope();
  const items = getInventory(scope.tenantId, scope.branchId);
  const transactions = getInventoryTransactions(scope.tenantId, scope.branchId, 15);
  const editing = edit ? items.find((item) => item.id === Number(edit)) : undefined;

  const stockValue = items.reduce((sum, item) => sum + item.stockQty * item.unitCost, 0);
  const lowStock = items.filter((item) => item.stockQty <= item.reorderLevel);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · Stock control</span>
          <h1>Inventory</h1>
          <p>Track ingredients, record stock in and out, and get low stock alerts.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> {saved === 'stock' ? 'Stock updated.' : 'Item saved.'}
        </div>
      ) : null}
      {deleted ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Stock item deleted.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Stock value</small>
          <strong>{formatMoney(stockValue)}</strong>
          <em>At current unit costs</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Stock items</small>
          <strong>{items.length}</strong>
          <em>Tracked ingredients and supplies</em>
        </div>
        <div className={`stat-card ${lowStock.length > 0 ? 'stat-card--red' : 'stat-card--green'}`}>
          <small>Low stock</small>
          <strong>{lowStock.length}</strong>
          <em>{lowStock.length > 0 ? 'Reorder these items soon' : 'All levels look healthy'}</em>
        </div>
      </div>

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Stock items</h2>
            <span className="card-count">{items.length}</span>
          </div>
          {items.length === 0 ? (
            <div className="empty">
              <p>No stock items yet. Add the ingredients you use.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>In stock</th>
                    <th>Reorder at</th>
                    <th>Unit cost</th>
                    <th>Adjust stock</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const low = item.stockQty <= item.reorderLevel;
                    return (
                      <tr key={item.id} className={low ? 'row-low' : ''}>
                        <td>
                          <strong>{item.name}</strong>
                          <small>Value {formatMoney(item.stockQty * item.unitCost)}</small>
                        </td>
                        <td>
                          <span className={`stock-badge ${low ? 'stock-badge--low' : 'stock-badge--ok'}`}>
                            {formatQty(item.stockQty)} {item.unit}
                          </span>
                        </td>
                        <td>
                          {formatQty(item.reorderLevel)} {item.unit}
                        </td>
                        <td>{formatMoney(item.unitCost)}</td>
                        <td>
                          <form action={adjustStock} className="adjust-form">
                            <input type="hidden" name="itemId" value={item.id} />
                            <select name="mode" defaultValue="in" aria-label={`Adjustment type for ${item.name}`}>
                              <option value="in">Add</option>
                              <option value="out">Use</option>
                              <option value="set">Set count</option>
                            </select>
                            <input
                              type="number"
                              name="qty"
                              step="any"
                              min="0"
                              required
                              placeholder="Qty"
                              aria-label={`Quantity for ${item.name}`}
                            />
                            <input type="text" name="note" maxLength={160} placeholder="Note" aria-label={`Note for ${item.name}`} />
                            <button type="submit" className="abtn abtn--primary abtn--sm">
                              Apply
                            </button>
                          </form>
                        </td>
                        <td>
                          <div className="row-actions">
                            <Link href={`/admin/inventory?edit=${item.id}`} className="abtn abtn--ghost abtn--sm">
                              <Pencil size={13} /> Edit
                            </Link>
                            <form action={deleteInventoryItem.bind(null, item.id)}>
                              <button type="submit" className="abtn abtn--danger abtn--sm">
                                Delete
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>{editing ? 'Edit stock item' : 'Add stock item'}</h2>
              {editing ? (
                <Link href="/admin/inventory" className="text-link">
                  Cancel
                </Link>
              ) : null}
            </div>
            <form action={saveInventoryItem} className="admin-form">
              <input type="hidden" name="id" value={editing?.id ?? 0} />
              <div className="admin-field">
                <label htmlFor="inv-name">Item name</label>
                <input id="inv-name" name="name" type="text" required minLength={2} maxLength={80} defaultValue={editing?.name ?? ''} placeholder="Chicken Breast" />
              </div>
              <div className="form-grid form-grid--3">
                <div className="admin-field">
                  <label htmlFor="inv-unit">Unit</label>
                  <input id="inv-unit" name="unit" type="text" maxLength={16} defaultValue={editing?.unit ?? 'kg'} placeholder="kg, pcs, L" />
                </div>
                <div className="admin-field">
                  <label htmlFor="inv-reorder">Reorder at</label>
                  <input id="inv-reorder" name="reorderLevel" type="number" min="0" step="any" defaultValue={editing?.reorderLevel ?? 0} />
                </div>
                <div className="admin-field">
                  <label htmlFor="inv-cost">Unit cost (৳)</label>
                  <input id="inv-cost" name="unitCost" type="number" min="0" step="0.01" defaultValue={editing?.unitCost ?? 0} />
                </div>
              </div>
              {editing ? (
                <p className="field-note">Change the stock count with the adjust form in the table.</p>
              ) : (
                <div className="admin-field">
                  <label htmlFor="inv-stock">Opening stock</label>
                  <input id="inv-stock" name="stockQty" type="number" min="0" step="any" defaultValue={0} />
                </div>
              )}
              <button type="submit" className="abtn abtn--primary abtn--block">
                {editing ? 'Save item' : 'Add stock item'}
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Recent stock movements</h2>
            </div>
            {transactions.length === 0 ? (
              <div className="empty">
                <p>No stock movements yet.</p>
              </div>
            ) : (
              <ul className="mini-list">
                {transactions.map((tx) => (
                  <li key={tx.id}>
                    <div>
                      <strong>{tx.itemName}</strong>
                      <small>
                        {formatDateTime(tx.createdAt)} · {tx.note || TX_LABELS[tx.type] || tx.type}
                      </small>
                    </div>
                    <span className={`qty-change ${tx.changeQty < 0 ? 'is-negative' : 'is-positive'}`}>
                      {tx.changeQty > 0 ? '+' : ''}
                      {formatQty(tx.changeQty)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
