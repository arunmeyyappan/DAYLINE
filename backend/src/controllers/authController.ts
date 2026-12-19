import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models';
import { config } from '../config';
import { AppError } from '../middleware/errorHandler';
import { AuthenticatedRequest } from '../middleware/auth';
import { registerSchema, loginSchema, refreshTokenSchema } from '../utils/validationSchemas';
import { JWTPayload, AuthTokens } from '@dayline/shared';

const generateTokens = (userId: string, deviceId: string): AuthTokens => {
  const now = Math.floor(Date.now() / 1000);
  const accessExpirySeconds = parseDuration(config.jwt.accessExpiry);
  const refreshExpirySeconds = parseDuration(config.jwt.refreshExpiry);
  
  const accessPayload: JWTPayload = { sub: userId, deviceId, type: 'access', iat: now, exp: now + accessExpirySeconds };
  const refreshPayload: JWTPayload = { sub: userId, deviceId, type: 'refresh', iat: now, exp: now + refreshExpirySeconds };
  
  const accessToken = jwt.sign(accessPayload, config.jwt.secret);
  const refreshToken = jwt.sign(refreshPayload, config.jwt.secret);
  
  return { accessToken, refreshToken, expiresIn: accessExpirySeconds };
};

function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) return 900; // default 15m
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's': return value;
    case 'm': return value * 60;
    case 'h': return value * 3600;
    case 'd': return value * 86400;
    default: return 900;
  }
}

export const register = async (req: Request, res: Response): Promise<void> => {
  const { email, password, name } = req.body;
  
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }
  
  const passwordHash = await bcrypt.hash(password, 12);
  
  const user = await User.create({
    email,
    passwordHash,
    name,
    settings: {},
  });
  
  const deviceId = req.headers['x-device-id'] as string || `device-${Date.now()}`;
  const tokens = generateTokens(user._id.toString(), deviceId);
  
  // Update last login
  user.lastLoginAt = new Date();
  await user.save();
  
  res.status(201).json({
    success: true,
    data: {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        settings: user.settings,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      tokens,
    },
  });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;
  
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  
  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been disabled');
  }
  
  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  
  const deviceId = req.headers['x-device-id'] as string || `device-${Date.now()}`;
  const tokens = generateTokens(user._id.toString(), deviceId);
  
  user.lastLoginAt = new Date();
  await user.save();
  
  res.json({
    success: true,
    data: {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        settings: user.settings,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      tokens,
    },
  });
};

export const logout = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  // In a production app, you would blacklist the refresh token
  // For now, we just return success
  res.json({ success: true, message: 'Logged out successfully' });
};

export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body;
  
  if (!refreshToken) {
    throw new AppError(400, 'MISSING_TOKEN', 'Refresh token is required');
  }
  
  try {
    const decoded = jwt.verify(refreshToken, config.jwt.secret) as JWTPayload;
    
    if (decoded.type !== 'refresh') {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid token type');
    }
    
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      throw new AppError(401, 'USER_NOT_FOUND', 'User not found or inactive');
    }
    
    const deviceId = decoded.deviceId;
    const tokens = generateTokens(user._id.toString(), deviceId);
    
    res.json({
      success: true,
      data: tokens,
    });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Refresh token expired');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid refresh token');
    }
    throw error;
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Not authenticated');
  }
  
  const user = req.user;
  res.json({
    success: true,
    data: {
      id: user._id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      settings: user.settings,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};

export const updateMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Not authenticated');
  }
  
  const { name, avatar } = req.body;
  const user = req.user;
  
  if (name) user.name = name;
  if (avatar) user.avatar = avatar;
  
  await user.save();
  
  res.json({
    success: true,
    data: {
      id: user._id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      settings: user.settings,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};

export const updateSettings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Not authenticated');
  }
  
  const user = req.user;
  user.settings = { ...user.settings.toObject(), ...req.body };
  await user.save();
  
  res.json({
    success: true,
    data: user.settings,
  });
};

export const changePassword = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Not authenticated');
  }
  
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }
  
  const isValid = await bcrypt.compare(currentPassword, user.passwordHash!);
  if (!isValid) {
    throw new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect');
  }
  
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  
  res.json({ success: true, message: 'Password changed successfully' });
};