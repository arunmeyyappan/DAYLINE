import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { getUser } from '../middleware/auth';
import {
  clearAuthCookie,
  setAuthCookie,
  signToken,
} from '../utils/auth';
import {
  deleteAccount,
  getCurrentUser,
  loginUser,
  registerUser,
  updateProfile,
} from '../services/authService';
import type {
  LoginInput,
  RegisterInput,
} from '../validators/authValidators';

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body as RegisterInput);
  setAuthCookie(res, signToken(result.user));
  sendSuccess(res, result, 201);
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body as LoginInput);
  setAuthCookie(res, signToken(result.user));
  sendSuccess(res, result);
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
