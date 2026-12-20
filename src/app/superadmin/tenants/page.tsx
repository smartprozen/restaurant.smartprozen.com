import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { ProvisionTenantForm } from '@/components/superadmin/ProvisionTenantForm';
import { runBillingSweepAction, updateTenantAction } from '@/app/admin/actions';
import { formatDate, formatMoney } from '@/lib/format';
import { getPlatformPlans, getPlatformTenants } from '@/lib/queries';
import { ROOT_DOMAIN } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tenants · Super Admin' };

export default async function SuperadminTenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; swept?: string; error?: string }>;
}) {
  const { saved, swept, error } = await searchParams;
  const tenants = getPlatformTenants();
  const plans = getPlatformPlans();

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Platform control</span>
          <h1>Tenants &amp; Domains</h1>
          <p>Provision restaurants, manage plans, billing cycle, trial, grace and suspension.</p>
        </div>
        <div className="page-head__actions">
          <form action={runBillingSweepAction}>
            <button type="submit" className="abtn abtn--ghost">
              Run trial / grace sweep
            </button>
          </form>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Tenant updated.
        </div>
      ) : null}
      {swept ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Billing sweep completed.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <section className="card">
        <div className="card-head">
          <h2>Onboard a new tenant</h2>
        </div>
        <ProvisionTenantForm plans={plans} />
        <p className="card-note">New tenants start on a 14-day trial. Subdomain format: slug.{ROOT_DOMAIN}.</p>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>All tenants</h2>
          <span className="card-count">{tenants.length} restaurants</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Plan &amp; billing</th>
                <th>Status</th>
                <th>Orders / revenue</th>
                <th>Domains</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td>
                    <strong>{tenant.name}</strong>
                    <small>#{tenant.id} · {tenant.slug}</small>
                    <small>{tenant.admins} admin login(s)</small>
                  </td>
                  <td>
                    <form action={updateTenantAction} style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
                      <input type="hidden" name="id" value={tenant.id} />
                      <input type="hidden" name="action" value="plan" />
                      <select name="planId" defaultValue={tenant.planId} aria-label="Plan">
                        {plans.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name} · {formatMoney(plan.priceMonthly)}/mo
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="abtn abtn--ghost abtn--sm">
                        Set plan
                      </button>
                    </form>
                    <form action={updateTenantAction} style={{ display: 'flex', gap: 4 }}>
                      <input type="hidden" name="id" value={tenant.id} />
                      <input type="hidden" name="action" value="billing" />
                      <select name="billingCycle" defaultValue={tenant.billingCycle} aria-label="Billing cycle">
                        <option value="monthly">Monthly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                      <button type="submit" className="abtn abtn--ghost abtn--sm">
                        Save
                      </button>
                    </form>
                  </td>
                  <td>
                    <span className="status-pill">{tenant.status}</span>
                    <small style={{ display: 'block' }}>Trial ends: {tenant.trialEndsAt ? formatDate(tenant.trialEndsAt) : '—'}</small>
                    <small style={{ display: 'block' }}>Grace ends: {tenant.graceEndsAt ? formatDate(tenant.graceEndsAt) : '—'}</small>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                      <form action={updateTenantAction}>
                        <input type="hidden" name="id" value={tenant.id} />
                        <input type="hidden" name="action" value="suspend" />
                        <button type="submit" className="abtn abtn--ghost abtn--sm">Suspend</button>
                      </form>
                      <form action={updateTenantAction}>
                        <input type="hidden" name="id" value={tenant.id} />
                        <input type="hidden" name="action" value="activate" />
                        <button type="submit" className="abtn abtn--ghost abtn--sm">Activate</button>
                      </form>
                      <form action={updateTenantAction}>
                        <input type="hidden" name="id" value={tenant.id} />
                        <input type="hidden" name="action" value="grace" />
                        <button type="submit" className="abtn abtn--ghost abtn--sm">Grace 7d</button>
                      </form>
                      <form action={updateTenantAction}>
                        <input type="hidden" name="id" value={tenant.id} />
                        <input type="hidden" name="action" value="reset_trial" />
                        <button type="submit" className="abtn abtn--ghost abtn--sm">New trial</button>
                      </form>
                    </div>
                  </td>
                  <td>
                    <strong>{tenant.orders} orders</strong>
                    <small>{formatMoney(tenant.revenue)} revenue</small>
                  </td>
                  <td>
                    <small style={{ display: 'block' }}>slug.{ROOT_DOMAIN}</small>
                    <form action={updateTenantAction} style={{ display: 'flex', gap: 4 }}>
                      <input type="hidden" name="id" value={tenant.id} />
                      <input type="hidden" name="action" value="domain" />
                      <input type="text" name="customDomain" defaultValue={tenant.customDomain} placeholder="custom domain" aria-label="Custom domain" />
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
      </section>
    </>
  );
}
