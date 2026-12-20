import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { runPayroll } from '@/app/admin/actions';
import { formatMoney } from '@/lib/format';
import { getPayroll } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Payroll' };

export default async function AdminPayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  requireFeature(scope, 'payroll');
  const payroll = getPayroll(scope.tenantId, scope.branchId);
  const period = new Date().toISOString().slice(0, 7);
  const totalNet = payroll.reduce((sum, item) => sum + item.net, 0);
  const totalTips = payroll.reduce((sum, item) => sum + item.tips, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">HR · Payroll</span>
          <h1>Payroll &amp; Payslips</h1>
          <p>Generate a payslip for every active employee for a period. Each payslip posts to the General Ledger once.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Payroll run finished. {saved} new payslip(s) created.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Payslips</small>
          <strong>{payroll.length}</strong>
          <em>All periods</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Total net pay</small>
          <strong>{formatMoney(totalNet)}</strong>
          <em>All payslips</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Tips paid</small>
          <strong>{formatMoney(totalTips)}</strong>
          <em>Included in net</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Run payroll</h2>
        </div>
        <form action={runPayroll} className="admin-form">
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="pay-period">Period (YYYY-MM)</label>
              <input id="pay-period" name="period" type="month" defaultValue={period} required />
            </div>
            <div className="admin-field">
              <label htmlFor="pay-tips">Tips per employee (৳)</label>
              <input id="pay-tips" name="tips" type="number" min="0" step="0.01" defaultValue="0" />
            </div>
          </div>
          <button type="submit" className="abtn abtn--primary">
            Run payroll
          </button>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Payslips</h2>
        </div>
        {payroll.length === 0 ? (
          <div className="empty">
            <p>No payslips yet. Add active staff, then run payroll for a period.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Period</th>
                  <th>Basic</th>
                  <th>Tips</th>
                  <th>Deductions</th>
                  <th>Net</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payroll.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.employeeName}</strong>
                    </td>
                    <td>{item.period}</td>
                    <td>{formatMoney(item.basic)}</td>
                    <td>{formatMoney(item.tips)}</td>
                    <td>{formatMoney(item.advances + item.deductions)}</td>
                    <td>
                      <strong>{formatMoney(item.net)}</strong>
                    </td>
                    <td>
                      <span className="status-pill">{item.status}</span>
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
