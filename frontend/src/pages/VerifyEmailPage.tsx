import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Form';
import { useAuthStore } from '../stores/authStore';
import { useCooldown, useOtpConfig } from '../hooks/useOtpConfig';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import type { Settings, User } from '../types';

interface Errors {
  email?: string;
  code?: string;
  form?: string;
}

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const otpConfig = useOtpConfig();
  const [cooldown, setCooldown] = useCooldown();

  const params = new URLSearchParams(location.search);
  const stateEmail = (location.state as { email?: string } | null)?.email ?? '';
  const [email, setEmail] = useState(stateEmail || params.get('email') || '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const sendCode = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setErrors({ email: 'Enter your email address.' });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      await api.post('/auth/email/verify/send', { email: trimmed });
      setSent(true);
      setCooldown(otpConfig.resendCooldownSeconds);
      toast.success(`If that account needs verification, a code is on its way to ${trimmed}.`);
    } catch (error) {
      setErrors({ form: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    await sendCode();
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
      const result = await api.post<{ user: User; settings: Settings }>(
        '/auth/email/verify/confirm',
        { email: email.trim(), code: code.trim() },
      );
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
    if (cooldown > 0 || submitting) return;
    await sendCode();
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Accounts created before email verification was introduced need one quick confirmation before signing in."
      footer={
        <>
          Already verified?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {!sent ? (
        <form onSubmit={handleSend} noValidate className="space-y-4">
          {errors.form ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
            >
              {errors.form}
            </div>
          ) : null}
          <Field label="Email address" htmlFor="verify-email" error={errors.email}>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="verify-email"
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
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            {submitting ? 'Sending code…' : 'Send verification code'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerify} noValidate className="space-y-4">
          {errors.form ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
            >
              {errors.form}
            </div>
          ) : null}
          <div className="flex items-center justify-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/10 text-accent">
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            </div>
          </div>
          <Field
            label="Verification code"
            htmlFor="verify-code"
            error={errors.code}
            hint={`We sent a ${otpConfig.length}-digit code to ${email.trim()}. It expires in ${otpConfig.expiresInMinutes} minutes.`}
          >
            <Input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={otpConfig.length}
              placeholder={'0'.repeat(otpConfig.length)}
              className="text-center text-lg tracking-[0.4em]"
              value={code}
              aria-invalid={Boolean(errors.code)}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, otpConfig.length));
                if (errors.code) setErrors((prev) => ({ ...prev, code: undefined }));
              }}
            />
          </Field>
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            {submitting ? 'Verifying…' : 'Verify email & sign in'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
          <div className="flex items-center justify-between gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setCode('');
                setErrors({});
              }}
              className="font-medium text-muted transition-colors hover:text-ink"
            >
              Use a different email
            </button>
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={submitting || cooldown > 0}
              className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
