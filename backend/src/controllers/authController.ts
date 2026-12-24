import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { getUser } from '../middleware/auth';
import { env } from '../config/env';
import {
  clearAuthCookie,
  extractToken,
  setAuthCookie,
  verifyToken,
} from '../utils/auth';
import {
  consumeRegistrationOtp,
  resendRegistrationOtp,
} from '../services/otpService';
import {
  changePassword,
  completeRegistration,
  confirmEmailChange,
  deleteAccount,
  getCurrentUser,
  loginUser,
  resetPasswordWithOtp,
  startEmailChange,
  startEmailVerification,
  startLoginOtp,
  startPasswordReset,
  startRegistration,
  updateProfile,
  verifyEmailWithOtp,
  verifyLoginOtp,
} from '../services/authService';
import {
  createSession,
  listSessions,
  revokeAllSessions,
  revokeSession,
  revokeSessionByTokenId,
  type IssuedSession,
} from '../services/sessionService';
import { listAuthAuditEvents, recordAuthEvent } from '../services/auditService';
import { AppError } from '../utils/AppError';
import type {
  ChangePasswordInput,
  EmailChangeConfirmInput,
  EmailChangeRequestInput,
  LoginInput,
  LoginOtpRequestInput,
  LoginOtpVerifyInput,
  PasswordForgotInput,
  PasswordResetInput,
  RegisterInput,
  SendOtpInput,
  VerifyEmailConfirmInput,
  VerifyEmailSendInput,
  VerifyOtpInput,
} from '../validators/authValidators';

async function startUserSession(
  req: Request,
  res: Response,
  user: { id: string; email: string; name: string },
): Promise<IssuedSession> {
  const session = await createSession(user, req);
  setAuthCookie(res, session.token);
  return session;
}

export const register = asyncHandler(async (req, res) => {
  const input = req.body as RegisterInput;
  try {
    const result = await startRegistration(input);
    await recordAuthEvent(req, 'register_request', {
      email: input.email,
      success: true,
    });
    sendSuccess(
      res,
      {
        ...result,
        otpSent: true,
        emailVerified: false,
      },
      201,
    );
  } catch (error) {
    await recordAuthEvent(req, 'register_request', {
      email: input.email,
      success: false,
      metadata: { code: error instanceof AppError ? error.code : 'UNKNOWN' },
    });
    throw error;
  }
});

export const login = asyncHandler(async (req, res) => {
  const input = req.body as LoginInput;
  try {
    const result = await loginUser(input);
    await startUserSession(req, res, result.user);
    await recordAuthEvent(req, 'login_success', {
      userId: result.user.id,
      email: result.user.email,
    });
    sendSuccess(res, result);
  } catch (error) {
    await recordAuthEvent(req, 'login_failed', {
      email: input.email,
      success: false,
      metadata: { code: error instanceof AppError ? error.code : 'UNKNOWN' },
    });
    throw error;
  }
});

export const sendOtp = asyncHandler(async (req, res) => {
  const { email } = req.body as SendOtpInput;
  const result = await resendRegistrationOtp(email);
  sendSuccess(res, result);
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, code, purpose } = req.body as VerifyOtpInput;
  if (purpose !== 'register') {
    throw AppError.badRequest('Only registration verification is supported.');
  }

  const pending = await consumeRegistrationOtp(email, code);
  const result = await completeRegistration(pending);
  await startUserSession(req, res, result.user);
  await recordAuthEvent(req, 'register_verify', {
    userId: result.user.id,
    email: result.user.email,
  });
  sendSuccess(res, {
    user: result.user,
    settings: result.settings,
    emailVerified: true,
  });
});

export const loginOtpRequest = asyncHandler(async (req, res) => {
  const { email } = req.body as LoginOtpRequestInput;
  const result = await startLoginOtp(email);
  await recordAuthEvent(req, 'otp_login_request', { email });
  sendSuccess(res, result);
});

export const loginOtpVerify = asyncHandler(async (req, res) => {
  const { email, code } = req.body as LoginOtpVerifyInput;
  try {
    const result = await verifyLoginOtp(email, code);
    await startUserSession(req, res, result.user);
    await recordAuthEvent(req, 'otp_login_verify', {
      userId: result.user.id,
      email: result.user.email,
    });
    sendSuccess(res, result);
  } catch (error) {
    await recordAuthEvent(req, 'otp_login_verify', {
      email,
      success: false,
      metadata: { code: error instanceof AppError ? error.code : 'UNKNOWN' },
    });
    throw error;
  }
});

export const passwordForgot = asyncHandler(async (req, res) => {
  const { email } = req.body as PasswordForgotInput;
  const result = await startPasswordReset(email);
  await recordAuthEvent(req, 'password_reset_request', { email });
  sendSuccess(res, result);
});

export const passwordReset = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body as PasswordResetInput;
  try {
    const result = await resetPasswordWithOtp(email, code, newPassword);
    await recordAuthEvent(req, 'password_reset', { email });
    sendSuccess(res, result);
  } catch (error) {
    await recordAuthEvent(req, 'password_reset', {
      email,
      success: false,
      metadata: { code: error instanceof AppError ? error.code : 'UNKNOWN' },
    });
    throw error;
  }
});

export const changeMyPassword = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const input = req.body as ChangePasswordInput;
  const updated = await changePassword(user.id, input, req.authTokenId);
  await recordAuthEvent(req, 'password_change', { userId: user.id, email: user.email });
  sendSuccess(res, { user: updated });
});

export const requestEmailChange = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { newEmail, password } = req.body as EmailChangeRequestInput;
  const result = await startEmailChange(user.id, newEmail, password);
  await recordAuthEvent(req, 'email_change_request', {
    userId: user.id,
    email: user.email,
    metadata: { newEmail: result.email },
  });
  sendSuccess(res, result);
});

export const confirmMyEmailChange = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { newEmail, code } = req.body as EmailChangeConfirmInput;
  const updated = await confirmEmailChange(user.id, newEmail, code);
  await recordAuthEvent(req, 'email_change', {
    userId: user.id,
    email: updated.email,
    metadata: { previousEmail: user.email },
  });
  sendSuccess(res, { user: updated });
});

export const sendVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = req.body as VerifyEmailSendInput;
  const result = await startEmailVerification(email);
  await recordAuthEvent(req, 'email_verify_request', { email });
  sendSuccess(res, result);
});

export const confirmVerificationEmail = asyncHandler(async (req, res) => {
  const { email, code } = req.body as VerifyEmailConfirmInput;
  const result = await verifyEmailWithOtp(email, code);
  await startUserSession(req, res, result.user);
  await recordAuthEvent(req, 'email_verify', {
    userId: result.user.id,
    email: result.user.email,
  });
  sendSuccess(res, {
    user: result.user,
    settings: result.settings,
    emailVerified: true,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const { token } = extractToken(req);
  let userId: string | undefined;
  let tokenId: string | undefined = req.authTokenId;
  let email: string | undefined;
  if (token) {
    try {
      const payload = verifyToken(token);
      userId = payload.sub;
      email = payload.email;
      tokenId = tokenId ?? payload.jti;
    } catch {
      // Expired/invalid tokens can still be cleared from the cookie.
    }
  }
  await revokeSessionByTokenId(tokenId);
  clearAuthCookie(res);
  if (userId) {
    await recordAuthEvent(req, 'logout', { userId, email });
  }
  sendSuccess(res, { loggedOut: true });
});

export const me = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await getCurrentUser(user.id);
  sendSuccess(res, result);
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const updated = await updateProfile(user.id, req.body);
  sendSuccess(res, { user: updated });
});

export const removeMe = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteAccount(user.id, (req.body as { password?: string }).password);
  clearAuthCookie(res);
  await recordAuthEvent(req, 'account_delete', { email: user.email });
  sendSuccess(res, { deleted: true });
});

export const listMySessions = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const sessions = await listSessions(user.id, req.authTokenId);
  sendSuccess(res, { sessions });
});

export const revokeMySession = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await revokeSession(user.id, req.params.id);
  await recordAuthEvent(req, 'session_revoke', { userId: user.id, email: user.email });
  sendSuccess(res, { revoked: true });
});

export const revokeMyOtherSessions = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const revoked = await revokeAllSessions(user.id, req.authTokenId);
  await recordAuthEvent(req, 'session_revoke', {
    userId: user.id,
    email: user.email,
    metadata: { count: revoked },
  });
  sendSuccess(res, { revoked });
});

export const myAuthActivity = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const limit = typeof req.query.limit === 'number' ? req.query.limit : 20;
  const events = await listAuthAuditEvents(user.id, limit);
  sendSuccess(res, { events });
});

/** Public OTP configuration consumed by the UI (length, expiry, resend cooldown). */
export const getOtpConfig = asyncHandler(async (_req, res) => {
  sendSuccess(res, {
    otp: {
      length: env.otp.length,
      expiresInMinutes: env.otp.expiresInMinutes,
      maxAttempts: env.otp.maxAttempts,
      resendCooldownSeconds: env.otp.resendCooldownSeconds,
    },
  });
});
