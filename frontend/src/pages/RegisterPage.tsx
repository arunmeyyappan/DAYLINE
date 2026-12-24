import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { GoogleIcon } from '../components/ui/GoogleIcon';
import { Field, Input } from '../components/ui/Form';
import { useAuthStore } from '../stores/authStore';
import {
  api,
  getErrorMessage,
  getFieldErrors,
  googleAuthErrorMessage,
  googleAuthUrl,
} from '../lib/api';
import type { Settings, User } from '../types';

type Step = 'form' | 'otp';

interface Errors {
  name?: string;
  email?: string;
  password?: string;
  code?: string;
  form?: string;
}

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function passwordScore(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ['Too short', 'Fair', 'Good', 'Strong', 'Excellent'];
  return { score: Math.min(4, score), label: labels[Math.min(4, score)] };
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const oauthMessage = googleAuthErrorMessage(
    new URLSearchParams(location.search).get('error'),
  );

  const [step, setStep] = useState<Step>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [otpConfig, setOtpConfig] = useState<{
    length: number;
    expiresInMinutes: number;
    resendCooldownSeconds: number;
  }>({ length: 6, expiresInMinutes: 10, resendCooldownSeconds: 60 });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => passwordScore(password), [password]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Read the OTP policy (length, expiry, resend cooldown) from the server so
  // the UI stays in sync with the backend configuration instead of hardcoding it.
  useEffect(() => {
    api.get<{
      otp: { length: number; expiresInMinutes: number; resendCooldownSeconds: number };
    }>('/auth/config').then(({ otp }) => setOtpConfig(otp)).catch(() => {
      // Keep the sensible defaults if the config endpoint is unreachable.
    });
  }, []);

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Errors = {};
    if (name.trim().length < 2) nextErrors.name = 'Enter your name (at least 2 characters).';
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters.';
    else if (password.length > 72) nextErrors.password = 'Use 72 characters or fewer.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/auth/register', {
        name: name.trim(),
        email: email.trim(),
        password,
        timezone: detectTimezone(),
      });
      setCode('');
      setCooldown(otpConfig.resendCooldownSeconds);
      setStep('otp');
      toast.success(`We sent a ${otpConfig.length}-digit code to ${email.trim()}.`);
    } catch (error) {
      const mapped: Errors = {};
      for (const field of getFieldErrors(error)) {
        if (field.path === 'name') mapped.name = field.message;
        if (field.path === 'email') mapped.email = field.message;
        if (field.path === 'password') mapped.password = field.message;
      }
      if (Object.keys(mapped).length === 0) mapped.form = getErrorMessage(error);
      setErrors(mapped);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Errors = {};
    if (!code.trim()) nextErrors.code = 'Enter the verification code.';
    else if (!new RegExp(`^\\d{${otpConfig.length}}$`).test(code.trim())) {
      nextErrors.code = `Enter a valid ${otpConfig.length}-digit code.`;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await api.post<{ user: User; settings: Settings }>('/auth/verify-otp', {
        email: email.trim(),
        code: code.trim(),
        purpose: 'register',
      });
      setAuth(result.user, result.settings);
      toast.success('Email verified. Welcome to DAYLINE.');
      navigate('/', { replace: true });
    } catch (error) {
      const mapped: Errors = {};
      for (const field of getFieldErrors(error)) {
        if (field.path === 'code') mapped.code = field.message;
        if (field.path === 'email') mapped.email = field.message;
      }
      if (Object.keys(mapped).length === 0) mapped.form = getErrorMessage(error);
      setErrors(mapped);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setSubmitting(true);
    try {
      await api.post('/auth/send-otp', {
        email: email.trim(),
        purpose: 'register',
      });
      setCooldown(otpConfig.resendCooldownSeconds);
      toast.success('A new code has been sent.');
    } catch (error) {
      setErrors({ form: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToForm = () => {
    setStep('form');
    setCode('');
    setCooldown(0);
    setErrors({});
  };

  const strengthColors = ['bg-line-strong', 'bg-danger', 'bg-warning', 'bg-accent', 'bg-success'];

  return (
    <AuthLayout
      title={step === 'form' ? 'Create your DAYLINE' : 'Verify your email'}
      subtitle={
        step === 'form'
          ? 'One account for your tasks, calendar, focus sessions and insights. It takes less than a minute.'
          : `We sent a ${otpConfig.length}-digit verification code to ${email.trim()}. Enter it below to activate your account.`
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {step === 'form' ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => window.location.assign(googleAuthUrl)}
            >
              <GoogleIcon className="h-[18px] w-[18px]" />
              Sign up with Google
            </Button>

            <div
              className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted/70"
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-line" />
              or use email
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        ) : null}

        <form onSubmit={step === 'form' ? handleRegister : handleVerify} noValidate className="space-y-4">
          {errors.form ?? oauthMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
            >
              {errors.form ?? oauthMessage}
            </div>
          ) : null}

          {step === 'form' ? (
            <>
              <Field label="Full name" htmlFor="register-name" error={errors.name}>
                <div className="relative">
                  <UserIcon
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    className="pl-10"
                    value={name}
                    aria-invalid={Boolean(errors.name)}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                  />
                </div>
              </Field>

              <Field label="Email address" htmlFor="register-email" error={errors.email}>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-email"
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

              <Field
                label="Password"
                htmlFor="register-password"
                error={errors.password}
                hint="At least 8 characters. Mix letters, numbers or symbols for a stronger password."
              >
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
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
                {password ? (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
                      {[0, 1, 2, 3].map((index) => (
                        <span
                          key={index}
                          className={`h-1 rounded-full transition-colors ${
                            index < strength.score ? strengthColors[strength.score] : 'bg-surface2'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="w-16 text-right text-[11px] font-medium text-muted">
                      {strength.label}
                    </span>
                  </div>
                ) : null}
              </Field>

              <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
                {submitting ? 'Creating your account…' : 'Create account'}
                {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </Button>

              <p className="text-center text-[11.5px] leading-relaxed text-muted/80">
                Your timezone is detected automatically as{' '}
                <span className="font-medium text-muted">{detectTimezone()}</span> and can be
                changed later in Settings.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-center">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/10 text-accent">
                  <ShieldCheck className="h-7 w-7" aria-hidden="true" />
                </div>
              </div>

              <Field label="Verification code" htmlFor="register-otp" error={errors.code}>
                <Input
                  id="register-otp"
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
                      event.target.value
                        .replace(/\D/g, '')
                        .slice(0, otpConfig.length),
                    );
                    if (errors.code) setErrors((prev) => ({ ...prev, code: undefined }));
                  }}
                />
              </Field>

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                {submitting ? 'Verifying…' : 'Verify & create account'}
                {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </Button>

              <div className="flex items-center justify-between gap-3 text-[12px]">
                <button
                  type="button"
                  onClick={handleBackToForm}
                  className="font-medium text-muted transition-colors hover:text-ink"
                >
                  Change email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={submitting || cooldown > 0}
                  className="inline-flex items-center gap-1.5 font-semibold text-accent transition-opacity hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>

              <p className="text-center text-[11.5px] leading-relaxed text-muted/80">
                Check your spam folder if you don't see the email. The code expires in{' '}
                {otpConfig.expiresInMinutes} minutes.
              </p>
            </>
          )}
        </form>
      </div>
    </AuthLayout>
  );
}
