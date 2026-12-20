'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { loginAction } from '@/app/admin/actions';
import type { ActionState } from '@/lib/types';

const initialState: ActionState = { ok: false };

function SignInButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="abtn abtn--primary login-submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 size={17} className="spin" /> Signing in…
        </>
      ) : (
        <>
          Sign in to admin <ArrowRight size={17} />
        </>
      )}
    </button>
  );
}

export function LoginForm() {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');

  return (
    <form action={formAction} className="login-form">
      {state.error ? (
        <div className="login-alert" role="alert">
          <AlertCircle size={18} />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="admin-field">
        <label htmlFor="login-email">Email address</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          autoFocus
        />
      </div>

      <div className="admin-field">
        <label htmlFor="login-password">Password</label>
        <div className="login-pass">
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
          />
          <button
            type="button"
            className="login-pass__toggle"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <SignInButton />
    </form>
  );
}
