import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { deleteExpense, saveExpense } from '@/app/admin/actions';
import { formatMoney, todayIso } from '@/lib/format';
import { getExpenses } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Expenses' };

const CATEGORIES = ['Utilities', 'Rent', 'Salaries', 'Marketing', 'Transport', 'Maintenance', 'Packaging', 'General'];

export default async function AdminExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
}) {
  const { saved, deleted, error } = await searchParams;
  const scope = await getAdminScope();
  const expenses = getExpenses(scope.tenantId, scope.branchId);
  const monthPrefix = todayIso().slice(0, 7);
  const monthTotal = expenses
    .filter((expense) => expense.expenseDate.startsWith(monthPrefix))
    .reduce((sum, expense) => sum + expense.amount, 0);
  const allTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    if (!expense.expenseDate.startsWith(monthPrefix)) continue;
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + expense.amount);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · Spending</span>
          <h1>Expenses</h1>
          <p>Record bills and running costs to see the true profit at the end of the month.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Expense recorded.
        </div>
      ) : null}
      {deleted ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Expense deleted.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Expenses this month</small>
          <strong>{formatMoney(monthTotal)}</strong>
          <em>{monthPrefix}</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>All recorded expenses</small>
          <strong>{formatMoney(allTotal)}</strong>
          <em>{expenses.length} entries</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Top category this month</small>
          <strong>{byCategory.size > 0 ? [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0][0] : '—'}</strong>
          <em>{byCategory.size > 0 ? formatMoney([...byCategory.entries()].sort((a, b) => b[1] - a[1])[0][1]) : 'No expenses yet'}</em>
        </div>
      </div>

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Expense list</h2>
            <span className="card-count">{expenses.length}</span>
          </div>
          {expenses.length === 0 ? (
            <div className="empty">
              <p>No expenses recorded yet.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((expense) => (
                    <tr key={expense.id}>
                      <td>{expense.expenseDate}</td>
                      <td>
                        <span className="tag">{expense.category}</span>
                      </td>
                      <td>{expense.description || '—'}</td>
                      <td>
                        <strong>{formatMoney(expense.amount)}</strong>
                      </td>
                      <td>
                        <form action={deleteExpense.bind(null, expense.id)}>
                          <button type="submit" className="abtn abtn--danger abtn--sm">
                            Delete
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
            <h2>Add an expense</h2>
          </div>
          <form action={saveExpense} className="admin-form">
            <div className="admin-field">
              <label htmlFor="exp-cat">Category</label>
              <select id="exp-cat" name="category" defaultValue="Utilities">
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="exp-desc">Description</label>
              <input id="exp-desc" name="description" type="text" maxLength={200} placeholder="Electricity bill for November" />
            </div>
            <div className="form-grid">
              <div className="admin-field">
                <label htmlFor="exp-amount">Amount (৳)</label>
                <input id="exp-amount" name="amount" type="number" min="1" step="0.01" required placeholder="8500" />
              </div>
              <div className="admin-field">
                <label htmlFor="exp-date">Date</label>
                <input id="exp-date" name="expenseDate" type="date" required defaultValue={todayIso()} />
              </div>
            </div>
            <button type="submit" className="abtn abtn--primary abtn--block">
              Add expense
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
