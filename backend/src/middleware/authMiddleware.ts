import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AuthSession from '../models/AuthSession';
import User from '../models/User';

export const SESSION_COOKIE = 'law_session';

export interface AuthenticatedRequest extends Request {
  auth?: {
    user: {
      id: string;
      fullName: string;
      email: string;
      phone: string;
      role: 'user' | 'admin';
    };
    sessionId: string;
  };
}

export function getAuthSecret() {
  const secret = process.env.AUTH_JWT_SECRET || process.env.ADMIN_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_JWT_SECRET must contain at least 32 characters');
  return secret;
}

export function sessionTokenFromRequest(req: Request) {
  const cookieHeader = req.headers.cookie || '';
  const cookie = cookieHeader.split(';').map(part => part.trim()).find(part => part.startsWith(`${SESSION_COOKIE}=`));
  const cookieToken = cookie?.slice(SESSION_COOKIE.length + 1);
  if (cookieToken) return decodeURIComponent(cookieToken);
  const header = req.header('authorization');
  return header?.startsWith('Bearer ') ? header.slice(7) : '';
}

export async function resolveSession(token: string) {
  if (!token) return null;
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, getAuthSecret(), {
      issuer: 'legal-case-advisor',
      audience: 'legal-case-advisor-web',
    });
  } catch {
    return null;
  }
  if (typeof payload !== 'object' || typeof payload.sub !== 'string' || typeof payload.sid !== 'string') return null;
  const session = await AuthSession.findOne({
    sessionId: payload.sid,
    userId: payload.sub,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive || (user.role !== 'user' && user.role !== 'admin')) return null;
  return {
    sessionId: session.sessionId,
    user: {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role as 'user' | 'admin',
    },
  };
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Authentication service is temporarily unavailable' });
  }
  try {
    const auth = await resolveSession(sessionTokenFromRequest(req));
    if (!auth) return res.status(401).json({ error: 'Authentication required' });
    req.auth = auth;
    return next();
  } catch (error) {
    console.error('[Authentication Error]', error);
    return res.status(503).json({ error: 'Authentication service is temporarily unavailable' });
  }
}

export function authorizeUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.auth?.user.role !== 'user') return res.status(403).json({ error: 'User access required' });
  return next();
}

export function authorizeAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.auth?.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  return next();
}

export const requireAdmin = [authenticateToken, authorizeAdmin];
