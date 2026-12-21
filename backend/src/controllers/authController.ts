import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { getUser } from '../middleware/auth';
import {
  clearAuthCookie,
  setAuthCookie,
  signToken,
} from '../utils/auth';
import {
  consumeRegistrationOtp,
  resendRegistrationOtp,
} from '../services/otpService';
import {
  completeRegistration,
  deleteAccount,
  getCurrentUser,
  loginUser,
  startRegistration,
  updateProfile,
} from '../services/authService';
import { AppError } from '../utils/AppError';
import type {
  LoginInput,
  RegisterInput,
  SendOtpInput,
  VerifyOtpInput,
} from '../validators/authValidators';

export const register = asyncHandler(async (req, res) => {
  const result = await startRegistration(req.body as RegisterInput);
  sendSuccess(
    res,
    {
      ...result,
      otpSent: true,
      emailVerified: false,
    },
    201,
  );
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body as LoginInput);
  setAuthCookie(res, signToken(result.user));
  sendSuccess(res, result);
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

  setAuthCookie(res, signToken(result.user));
  sendSuccess(res, {
    user: result.user,
    settings: result.settings,
    emailVerified: true,
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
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
  sendSuccess(res, { deleted: true });
});
