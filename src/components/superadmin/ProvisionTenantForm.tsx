'use client';

import { useActionState } from 'react';
import { provisionTenantAction } from '@/app/admin/actions';
import type { ActionState } from '@/lib/types';

const initial: ActionState = { ok: false };

export function ProvisionTenantForm({ plans }: { plans: Array<{ id: number; code: string; name: string }> }) {
  const [state, action, pending] = useActionState(provisionTenantAction, initial);
  return (
    <form action={action} className="admin-form">
      {state.error ? <div className="flash flash--error">{state.error}</div> : null}
      {state.ok && state.message ? <div className="flash flash--ok">{state.message}</div> : null}
      <div className="form-grid">
        <div className="admin-field">
          <label htmlFor="p-name">Restaurant name</label>
          <input id="p-name" name="name" type="text" required placeholder="Royal Kachchi" />
        </div>
        <div className="admin-field">
          <label htmlFor="p-slug">Slug (subdomain)</label>
          <input id="p-slug" name="slug" type="text" required placeholder="royalkachhi" />
        </div>
        <div className="admin-field">
          <label htmlFor="p-domain">Custom domain (optional)</label>
          <input id="p-domain" name="customDomain" type="text" placeholder="order.royalkachhi.com" />
        </div>
        <div className="admin-field">
          <label htmlFor="p-plan">Plan</label>
          <select id="p-plan" name="planCode" defaultValue="basic">
            {plans.map((plan) => (
              <option key={plan.id} value={plan.code}>
                {plan.name}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor="p-owner">Owner name</label>
          <input id="p-owner" name="ownerName" type="text" required />
        </div>
        <div className="admin-field">
          <label htmlFor="p-email">Owner email</label>
          <input id="p-email" name="ownerEmail" type="email" required />
        </div>
        <div className="admin-field">
          <label htmlFor="p-pass">Owner password (8+ characters)</label>
          <input id="p-pass" name="ownerPassword" type="password" required minLength={8} />
        </div>
        <div className="admin-field">
          <label htmlFor="p-sample">Sample menu</label>
          <select id="p-sample" name="sampleMenu" defaultValue="on">
            <option value="on">Yes, copy starter menu</option>
            <option value="off">No, start empty</option>
          </select>
        </div>
      </div>
      <button type="submit" className="abtn abtn--primary" disabled={pending}>
        {pending ? 'Provisioning…' : 'Provision tenant'}
      </button>
    </form>
  );
}
