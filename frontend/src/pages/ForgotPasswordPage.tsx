import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Form';
import { useCooldown, useOtpConfig } from '../hooks/useOtpConfig';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';

interface Errors {
  email?: string;
  code?: string;
  newPassword?: string;
  confirmPassword?: string;
  form?: string;
}

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const otpConfig = useOtpConfig();
  const [cooldown, setCooldown] = useCooldown();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const nextErrors: Errors = {};
    if (!trimmedEmail) nextErrors.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) nextErrors.email = 'Enter a valid email address.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/auth/password/forgot', { email: trimmedEmail });
      setStep('reset');
      setCooldown(otpConfig.resendCooldownSeconds);
      toast.success('If an account exists for that email, a reset code is on its way.');
    } catch (error) {
      setErrors({ form: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    setSubmitting(true);
    try {
      await api.post('/auth/password/forgot', { email: email.trim() });
      setCooldown(otpConfig.resendCooldownSeconds);
      toast.success('A new reset code has been sent.');
    } catch (error) {
      setErrors({ form: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Errors = {};
    if (!code.trim()) nextErrors.code = 'Enter the verification code.';
    else if (!new RegExp(`^\\d{${otpConfig.length}}$`).test(code.trim())) {
      nextErrors.code = `Enter a valid ${otpConfig.length}-digit code.`;
    }
    if (newPassword.length < 8) nextErrors.newPassword = 'Use at least 8 characters.';
    else if (newPassword.length > 72) nextErrors.newPassword = 'Use 72 characters or fewer.';
    if (confirmPassword !== newPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/auth/password/reset', {
        email: email.trim(),
        code: code.trim(),
        newPassword,
      });
      toast.success('Your password has been reset. Sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (error) {
      const mapped: Errors = {};
      for (const field of getFieldErrors(error)) {
        if (field.path === 'email') mapped.email = field.message;
        if (field.path === 'code') mapped.code = field.message;
        if (field.path === 'newPassword') mapped.newPassword = field.message;
      }
      if (Object.keys(mapped).length === 0) mapped.form = getErrorMessage(error);
      setErrors(mapped);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={step === 'request' ? 'Reset your password' : 'Choose a new password'}
      subtitle={
        step === 'request'
          ? 'Enter the email address linked to your account and we will send a one-time reset code.'
          : `Enter the ${otpConfig.length}-digit code sent to ${email.trim()} and pick a new password.`
      }
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      {step === 'request' ? (
        <form onSubmit={handleRequest} noValidate className="space-y-4">
          {errors.form ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
            >
              {errors.form}
            </div>
          ) : null}
          <Field label="Email address" htmlFor="forgot-email" error={errors.email}>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="forgot-email"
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
            {submitting ? 'Sending code…' : 'Send reset code'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
          <p className="text-center text-[11.5px] leading-relaxed text-muted/80">
            For your privacy we always show the same confirmation, whether or not an account
            exists for that address.
          </p>
        </form>
      ) : (
        <form onSubmit={handleReset} noValidate className="space-y-4">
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
              <KeyRound className="h-7 w-7" aria-hidden="true" />
            </div>
          </div>
          <Field label="Reset code" htmlFor="forgot-code" error={errors.code}>
            <Input
              id="forgot-code"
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
          <Field label="New password" htmlFor="forgot-password" error={errors.newPassword}>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="forgot-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="pl-10 pr-11"
                value={newPassword}
                aria-invalid={Boolean(errors.newPassword)}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: undefined }));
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
          <Field
            label="Confirm new password"
            htmlFor="forgot-password-confirm"
            error={errors.confirmPassword}
          >
            <Input
              id="forgot-password-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={confirmPassword}
              aria-invalid={Boolean(errors.confirmPassword)}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
            />
          </Field>
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            {submitting ? 'Resetting…' : 'Reset password'}
            {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
          <div className="flex items-center justify-between gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setStep('request');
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
              className="font-semibold text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
          <p className="text-center text-[11.5px] leading-relaxed text-muted/80">
            Resetting your password signs out every other device.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
