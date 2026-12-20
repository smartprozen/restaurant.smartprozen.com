import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { saveJournal } from '@/app/admin/actions';
import { formatDate, formatMoney, todayIso } from '@/lib/format';
import { getJournalEntries, getLedgerAccounts, getLedgerTrialBalance } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Finance' };

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  requireFeature(scope, 'finance');
  const accounts = getLedgerAccounts(scope.tenantId);
  const trial = getLedgerTrialBalance(scope.tenantId);
  const journals = getJournalEntries(scope.tenantId, scope.branchId, 100);
  const totalDebit = trial.reduce((sum, row) => sum + row.debit, 0);
  const totalCredit = trial.reduce((sum, row) => sum + row.credit, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · General Ledger</span>
          <h1>Finance</h1>
          <p>Chart of accounts, trial balance and double-entry journals. Orders, expenses and payroll post here automatically.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Journal posted.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Total debits</small>
          <strong>{formatMoney(totalDebit)}</strong>
          <em>All accounts</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Total credits</small>
          <strong>{formatMoney(totalCredit)}</strong>
          <em>All accounts</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Ledger balance</small>
          <strong>{formatMoney(totalDebit - totalCredit)}</strong>
          <em>Debits minus credits</em>
        </div>
      </div>

      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <h2>Chart of accounts</h2>
            <span className="card-count">{accounts.length} accounts</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Debit</th>
                  <th>Credit</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {trial.map((row) => (
                  <tr key={row.code}>
                    <td>
                      <strong>{row.code}</strong>
                    </td>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{formatMoney(row.debit)}</td>
                    <td>{formatMoney(row.credit)}</td>
                    <td>
                      <strong>{formatMoney(row.balance)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Post a manual journal</h2>
          </div>
          <form action={saveJournal} className="admin-form">
            <div className="admin-field">
              <label htmlFor="j-date">Entry date</label>
              <input id="j-date" name="entryDate" type="date" defaultValue={todayIso()} required />
            </div>
            <div className="admin-field">
              <label htmlFor="j-memo">Memo</label>
              <input id="j-memo" name="memo" type="text" required placeholder="Owner capital introduced" />
            </div>
            <div className="admin-field">
              <label htmlFor="j-debit">Debit account</label>
              <select id="j-debit" name="debitAccount" required defaultValue="1000">
                {accounts.map((account) => (
                  <option key={account.id} value={account.code}>
                    {account.code} · {account.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="j-credit">Credit account</label>
              <select id="j-credit" name="creditAccount" required defaultValue="3000">
                {accounts.map((account) => (
                  <option key={account.id} value={account.code}>
                    {account.code} · {account.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="j-amount">Amount (৳)</label>
              <input id="j-amount" name="amount" type="number" min="0.01" step="0.01" required />
            </div>
            <button type="submit" className="abtn abtn--primary">
              Post journal
            </button>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Journal entries</h2>
          <span className="card-count">{journals.length} entries</span>
        </div>
        {journals.length === 0 ? (
          <div className="empty">
            <p>No journal entries yet. Completing an order or saving an expense posts one.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Date</th>
                  <th>Memo</th>
                  <th>Source</th>
                  <th>Lines</th>
                </tr>
              </thead>
              <tbody>
                {journals.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <strong>{entry.entryNo}</strong>
                    </td>
                    <td>{formatDate(entry.entryDate)}</td>
                    <td>{entry.memo}</td>
                    <td>{entry.source}</td>
                    <td>
                      {entry.lines.map((line) => (
                        <small key={line.id} style={{ display: 'block' }}>
                          {line.accountCode} {line.accountName} · Dr {formatMoney(line.debit)} · Cr {formatMoney(line.credit)}
                        </small>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
