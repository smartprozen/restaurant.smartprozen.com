import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { deleteEmployee, saveEmployee } from '@/app/admin/actions';
import { formatMoney } from '@/lib/format';
import { getEmployees } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Employees' };

export default async function AdminEmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const scope = await getAdminScope();
  requireFeature(scope, 'employees');
  const employees = getEmployees(scope.tenantId, scope.branchId);
  const monthlyPayroll = employees.filter((employee) => employee.active).reduce((sum, employee) => sum + employee.salary, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">HR · Staff</span>
          <h1>Employees</h1>
          <p>Staff records, roles, shifts and salary setup. Role based access for admins.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Employee saved.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Total staff</small>
          <strong>{employees.length}</strong>
          <em>{employees.filter((e) => e.active).length} active</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Monthly salary cost</small>
          <strong>{formatMoney(monthlyPayroll)}</strong>
          <em>Active staff basic salary</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Roles in use</small>
          <strong>{new Set(employees.map((e) => e.role)).size}</strong>
          <em>Kitchen, floor, delivery and more</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Staff list</h2>
          <span className="card-count">{employees.length} people</span>
        </div>
        {employees.length === 0 ? (
          <div className="empty">
            <p>No staff yet. Add your first employee below.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Shift</th>
                  <th>Salary</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <strong>{employee.name}</strong>
                    </td>
                    <td>{employee.phone || '—'}</td>
                    <td>{employee.role}</td>
                    <td>{employee.shift || '—'}</td>
                    <td>{formatMoney(employee.salary)}</td>
                    <td>
                      <span className="status-pill">{employee.active ? 'active' : 'inactive'}</span>
                    </td>
                    <td>
                      <form action={deleteEmployee.bind(null, employee.id)}>
                        <button type="submit" className="abtn abtn--ghost abtn--sm">
                          Remove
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
          <h2>Add staff</h2>
        </div>
        <form action={saveEmployee} className="admin-form">
          <div className="form-grid">
            <div className="admin-field">
              <label htmlFor="emp-name">Full name</label>
              <input id="emp-name" name="name" type="text" required />
            </div>
            <div className="admin-field">
              <label htmlFor="emp-phone">Phone</label>
              <input id="emp-phone" name="phone" type="tel" />
            </div>
            <div className="admin-field">
              <label htmlFor="emp-role">Role</label>
              <select id="emp-role" name="role" defaultValue="staff">
                <option value="staff">Staff</option>
                <option value="cashier">Cashier</option>
                <option value="chef">Chef</option>
                <option value="kitchen">Kitchen helper</option>
                <option value="rider">Rider</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="emp-shift">Shift</label>
              <input id="emp-shift" name="shift" type="text" placeholder="Morning / Evening" />
            </div>
            <div className="admin-field">
              <label htmlFor="emp-salary">Monthly salary (৳)</label>
              <input id="emp-salary" name="salary" type="number" min="0" step="0.01" defaultValue="0" />
            </div>
          </div>
          <button type="submit" className="abtn abtn--primary">
            Add employee
          </button>
        </form>
      </section>
    </>
  );
}
