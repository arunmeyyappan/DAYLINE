import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { GoogleIcon } from '../components/ui/GoogleIcon';
import { Field, Input } from '../components/ui/Form';
import { useAuthStore } from '../stores/authStore';
import { useCooldown, useOtpConfig } from '../hooks/useOtpConfig';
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
  code?: string;
  form?: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const otpConfig = useOtpConfig();
  const [cooldown, setCooldown] = useCooldown();

  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [otpSent, setOtpSent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  const oauthMessage = googleAuthErrorMessage(
    new URLSearchParams(location.search).get('error'),
  );

  const destination = from && from !== '/login' && from !== '/register' ? from : '/';

  const finishLogin = (result: { user: User; settings: Settings }) => {
    setAuth(result.user, result.settings);
    toast.success(`Welcome back, ${result.user.name.split(' ')[0]}.`);
    navigate(destination, { replace: true });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const nextErrors: Errors = {};
    if (!trimmedEmail) nextErrors.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) nextErrors.email = 'Enter a valid email address.';
    if (mode === 'password') {
      if (!password) nextErrors.password = 'Enter your password.';
    } else if (otpSent) {
      if (!code.trim()) nextErrors.code = 'Enter the verification code.';
      else if (!new RegExp(`^\\d{${otpConfig.length}}$`).test(code.trim())) {
        nextErrors.code = `Enter a valid ${otpConfig.length}-digit code.`;
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (mode === 'password') {
        const result = await api.post<{ user: User; settings: Settings }>('/auth/login', {
          email: trimmedEmail,
          password,
        });
        finishLogin(result);
        return;
      }

      if (!otpSent) {
        await api.post('/auth/login/otp', { email: trimmedEmail });
        setOtpSent(true);
        setCode('');
        setCooldown(otpConfig.resendCooldownSeconds);
        toast.success(`We sent a ${otpConfig.length}-digit sign-in code to ${trimmedEmail}.`);
        return;
      }

      const result = await api.post<{ user: User; settings: Settings }>(
        '/auth/login/otp/verify',
        { email: trimmedEmail, code: code.trim() },
      );
      finishLogin(result);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        const details = error.details as { email?: string } | undefined;
        toast.error('Verify your email address to continue.');
        navigate('/verify-email', {
          state: { email: details?.email ?? trimmedEmail },
        });
        return;
      }
      const mapped: Errors = {};
      for (const field of getFieldErrors(error)) {
        if (field.path === 'email') mapped.email = field.message;
        if (field.path === 'password') mapped.password = field.message;
        if (field.path === 'code') mapped.code = field.message;
      }
      if (Object.keys(mapped).length === 0) {
        mapped.form =
          mode === 'password' && error instanceof ApiError && error.status === 401
            ? 'Email or password is incorrect.'
            : getErrorMessage(error);
      }
      setErrors(mapped);
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: 'password' | 'otp') => {
    setMode(next);
    setOtpSent(false);
    setCode('');
    setPassword('');
    setErrors({});
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrors({ email: 'Enter your email address.' });
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/login/otp', { email: trimmedEmail });
      setCooldown(otpConfig.resendCooldownSeconds);
      toast.success('A new sign-in code has been sent.');
    } catch (error) {
      setErrors({ form: getErrorMessage(error) });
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

        <div className="flex justify-center">
          <div className="inline-flex rounded-xl border border-line bg-surface2/40 p-1 text-[12px] font-medium">
            <button
              type="button"
              onClick={() => switchMode('password')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                mode === 'password' ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => switchMode('otp')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                mode === 'otp' ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
              }`}
            >
              Email code
            </button>
          </div>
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

          {mode === 'password' ? (
            <>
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

              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </>
          ) : otpSent ? (
            <>
              <Field
                label="Sign-in code"
                htmlFor="login-otp"
                error={errors.code}
                hint={`Enter the ${otpConfig.length}-digit code sent to ${email.trim()}. It expires in ${otpConfig.expiresInMinutes} minutes.`}
              >
                <Input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={otpConfig.length}
                  placeholder={'0'.repeat(otpConfig.length)}
                  className="text-center text-lg tracking-[0.4em]"
                  value={code}
                  aria-invalid={Boolean(errors.code)}
                  onChange={(event) => {
                    setCode(
                      event.target.value.replace(/\D/g, '').slice(0, otpConfig.length),
                    );
                    if (errors.code) setErrors((prev) => ({ ...prev, code: undefined }));
                  }}
                />
              </Field>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={submitting || cooldown > 0}
                  className="text-[12px] font-semibold text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-line bg-surface2/30 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
              We will email you a {otpConfig.length}-digit one-time code. No password needed.
            </p>
          )}

          <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
            {submitting
              ? mode === 'password'
                ? 'Signing in…'
                : otpSent
                  ? 'Verifying…'
                  : 'Sending code…'
              : mode === 'password'
                ? 'Sign in'
                : otpSent
                  ? 'Verify & sign in'
                  : 'Email me a code'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
