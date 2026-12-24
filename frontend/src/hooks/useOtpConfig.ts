import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { OtpConfig } from '../types';

const DEFAULT_OTP_CONFIG: OtpConfig = {
  length: 6,
  expiresInMinutes: 10,
  maxAttempts: 5,
  resendCooldownSeconds: 60,
};

/** Loads the public OTP policy from the server so the UI never hardcodes it. */
export function useOtpConfig(): OtpConfig {
  const [config, setConfig] = useState<OtpConfig>(DEFAULT_OTP_CONFIG);

  useEffect(() => {
    let active = true;
    api
      .get<{ otp: OtpConfig }>('/auth/config')
      .then(({ otp }) => {
        if (active) setConfig({ ...DEFAULT_OTP_CONFIG, ...otp });
      })
      .catch(() => {
        // Keep the defaults if the config endpoint is unreachable.
      });
    return () => {
      active = false;
    };
  }, []);

  return config;
}

/** Countdown timer helper used by OTP resend buttons. */
export function useCooldown(): [number, (seconds: number) => void] {
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  return [cooldown, setCooldown];
}
