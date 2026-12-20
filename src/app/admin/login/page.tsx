import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Check, ChefHat, ShieldCheck } from 'lucide-react';
import { LoginForm } from '@/components/admin/LoginForm';
import { getCurrentAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default async function LoginPage() {
  const admin = await getCurrentAdmin();
  if (admin) redirect('/admin');

  const scope = await getStoreScope();
  const settings = getSettings(scope?.tenantId ?? 1);

  return (
    <div className="login-page">
      <section className="login-showcase">
        <div className="login-showcase__glow" aria-hidden="true" />
        <Link href="/" className="login-brand">
          <span className="login-brand__mark">
            <ChefHat size={21} />
          </span>
          <span>{settings.restaurant_name}</span>
        </Link>

        <div className="login-showcase__copy">
          <span className="login-eyebrow">Restaurant manager</span>
          <h1>
            Run the kitchen.
            <br />
            <span>Grow the business.</span>
          </h1>
          <p>Manage online orders, the menu, stock, suppliers, expenses and daily reports from one place.</p>
          <ul className="login-points">
            <li>
              <span>
                <Check size={13} strokeWidth={2.8} />
              </span>
              Accept and track food orders
            </li>
            <li>
              <span>
                <Check size={13} strokeWidth={2.8} />
              </span>
              Update menu prices and stock
            </li>
            <li>
              <span>
                <Check size={13} strokeWidth={2.8} />
              </span>
              See sales and profit reports
            </li>
          </ul>
        </div>

        <Link href="/" className="login-back">
          <ArrowLeft size={15} /> Back to storefront
        </Link>
      </section>

      <section className="login-panel">
        <div className="login-box">
          <span className="login-box__icon">
            <ShieldCheck size={22} />
          </span>
          <h2>Welcome back</h2>
          <p className="login-box__sub">Sign in with your admin email and password to manage the restaurant.</p>
          <LoginForm />
          <p className="login-help">Only the restaurant owner can sign in here.</p>
        </div>
      </section>
    </div>
  );
}
