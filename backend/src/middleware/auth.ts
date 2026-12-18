import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { User } from '../models';
import { JWTPayload } from '@dayline/shared';

export interface AuthenticatedRequest extends Request {
  user?: any;
  deviceId?: string;
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ 
        success: false, 
        error: { code: 'UNAUTHORIZED', message: 'No token provided' } 
      });
      return;
    }
    
    const token = authHeader.substring(7);
    
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    
    if (decoded.type !== 'access') {
      res.status(401).json({ 
        success: false, 
        error: { code: 'INVALID_TOKEN', message: 'Invalid token type' } 
      });
      return;
    }
    
    const user = await User.findById(decoded.sub).select('+passwordHash');
    
    if (!user || !user.isActive) {
      res.status(401).json({ 
        success: false, 
        error: { code: 'USER_NOT_FOUND', message: 'User not found or inactive' } 
      });
      return;
    }
    
    req.user = user;
    req.deviceId = decoded.deviceId;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ 
        success: false, 
        error: { code: 'TOKEN_EXPIRED', message: 'Access token expired' } 
      });
      return;
    }
    
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ 
        success: false, 
        error: { code: 'INVALID_TOKEN', message: 'Invalid token' } 
      });
      return;
    }
    
    res.status(500).json({ 
      success: false, 
      error: { code: 'AUTH_ERROR', message: 'Authentication error' } 
    });
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    
    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;
    
    if (decoded.type === 'access') {
      const user = await User.findById(decoded.sub).select('+passwordHash');
      if (user && user.isActive) {
        req.user = user;
        req.deviceId = decoded.deviceId;
      }
    }
    
    next();
  } catch {
    next();
  }
};

export const requireOwnership = (resourceUserIdField: string = 'userId') => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' } 
      });
      return;
    }
    
    const resourceUserId = req.body[resourceUserIdField] || req.params[resourceUserIdField];
    
    if (resourceUserId && resourceUserId.toString() !== req.user._id.toString()) {
      res.status(403).json({ 
        success: false, 
        error: { code: 'FORBIDDEN', message: 'Not authorized to access this resource' } 
      });
      return;
    }
    
    next();
  };
};