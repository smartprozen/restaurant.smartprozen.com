import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { savePlanAction } from '@/app/admin/actions';
import { formatMoney } from '@/lib/format';
import { getPlatformPlans } from '@/lib/queries';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Plans · Super Admin' };

const ALL_FEATURES = [
  'storefront', 'orders', 'menu', 'pos', 'kds', 'tables', 'reservations', 'dispatch',
  'inventory', 'suppliers', 'purchases', 'expenses', 'customers', 'reports',
  'employees', 'payroll', 'finance', 'multi_branch', 'ai_copilot',
];

export default async function SuperadminPlansPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const plans = getPlatformPlans();

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Subscription tiers</span>
          <h1>Plans &amp; Feature Flags</h1>
          <p>Gate modules per plan. Basic: Storefront + Orders. Pro adds POS, KDS, Tables and Inventory. Enterprise adds Payroll, Finance, Multi-Branch and AI Copilot.</p>
        </div>
      </div>

      {saved ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Plan updated.
        </div>
      ) : null}
      {error ? <div className="flash flash--error">{error}</div> : null}

      <div className="stat-grid stat-grid--3" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        {plans.map((plan) => (
          <form key={plan.id} action={savePlanAction} className="card admin-form">
            <input type="hidden" name="id" value={plan.id} />
            <div className="card-head">
              <h2>{plan.name}</h2>
              <span className="card-count">{plan.tenants} tenant(s)</span>
            </div>
            <div className="admin-field">
              <label htmlFor={`plan-name-${plan.id}`}>Plan name</label>
              <input id={`plan-name-${plan.id}`} name="name" type="text" defaultValue={plan.name} required />
            </div>
            <div className="admin-field">
              <label htmlFor={`plan-price-${plan.id}`}>Monthly price (৳)</label>
              <input id={`plan-price-${plan.id}`} name="priceMonthly" type="number" min="0" step="1" defaultValue={plan.priceMonthly} />
              <small className="field-note">Current: {formatMoney(plan.priceMonthly)} per month</small>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: '8px 0' }}>
              <legend className="field-note">Included modules</legend>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                {ALL_FEATURES.map((feature) => (
                  <label key={feature} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input type="checkbox" name="features" value={feature} defaultChecked={plan.features.includes(feature)} />
                    <span>{feature}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="abtn abtn--primary">
              Save plan
            </button>
          </form>
        ))}
      </div>
    </>
  );
}
