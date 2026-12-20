import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { GoogleIcon } from '../components/ui/GoogleIcon';
import { Field, Input } from '../components/ui/Form';
import { useAuthStore } from '../stores/authStore';
import {
  api,
  ApiError,
  getErrorMessage,
  getFieldErrors,
  googleAuthErrorMessage,
  googleAuthUrl,
} from '../lib/api';
import type { Settings, User } from '../types';

interface Errors {
  email?: string;
  password?: string;
  form?: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  const oauthMessage = googleAuthErrorMessage(
    new URLSearchParams(location.search).get('error'),
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Errors = {};
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await api.post<{ user: User; settings: Settings }>('/auth/login', {
        email: email.trim(),
        password,
      });
      setAuth(result.user, result.settings);
      toast.success(`Welcome back, ${result.user.name.split(' ')[0]}.`);
      navigate(from && from !== '/login' && from !== '/register' ? from : '/', {
        replace: true,
      });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      const mapped: Errors = {};
      for (const field of fieldErrors) {
        if (field.path === 'email') mapped.email = field.message;
        if (field.path === 'password') mapped.password = field.message;
      }
      if (Object.keys(mapped).length === 0) {
        mapped.form =
          error instanceof ApiError && error.status === 401
            ? 'Email or password is incorrect.'
            : getErrorMessage(error);
      }
      setErrors(mapped);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up your day exactly where you left it."
      footer={
        <>
          New to DAYLINE?{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="w-full"
          onClick={() => window.location.assign(googleAuthUrl)}
        >
          <GoogleIcon className="h-[18px] w-[18px]" />
          Continue with Google
        </Button>

        <div
          className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted/70"
          aria-hidden="true"
        >
          <span className="h-px flex-1 bg-line" />
          or use email
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {errors.form ?? oauthMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
            >
              {errors.form ?? oauthMessage}
            </div>
          ) : null}

        <Field label="Email address" htmlFor="login-email" error={errors.email}>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="login-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-10"
              value={email}
              aria-invalid={Boolean(errors.email)}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="login-password" error={errors.password}>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
              className="pl-10 pr-11"
              value={password}
              aria-invalid={Boolean(errors.password)}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Field>

          <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
            {submitting ? 'Signing in…' : 'Sign in'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
