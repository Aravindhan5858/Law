import { randomBytes, randomUUID, createHash } from 'crypto';
import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AuthSession from '../models/AuthSession';
import PasswordReset from '../models/PasswordReset';
import User from '../models/User';
import { sendPasswordReset } from '../services/emailService';
import { AuthenticatedRequest, authenticateToken } from '../middleware/authMiddleware';

const router = Router();
const SESSION_COOKIE = 'law_session';
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const REMEMBERED_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_DURATION_MS = 60 * 60 * 1000;
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

function authSecret() {
  const secret = process.env.AUTH_JWT_SECRET || process.env.ADMIN_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_JWT_SECRET must contain at least 32 characters');
  return secret;
}

function cookieOptions(maxAge?: number) {
  const production = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? 'none' as const : 'lax' as const,
    path: '/api/auth',
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function validEmail(value: unknown): value is string {
  return typeof value === 'string'
    && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isStrongPassword(value: unknown): value is string {
  return typeof value === 'string'
    && value.length >= 10
    && value.length <= 128
    && /[a-z]/.test(value)
    && /[A-Z]/.test(value)
    && /\d/.test(value)
    && /[^A-Za-z0-9]/.test(value);
}

function publicUser(user: { _id: mongoose.Types.ObjectId; fullName: string; email: string; phone: string; role: string }) {
  return { id: user._id.toString(), fullName: user.fullName, email: user.email, phone: user.phone, role: user.role };
}

async function createSession(user: InstanceType<typeof User>, rememberMe: boolean, res: Response) {
  const expiresAt = new Date(Date.now() + (rememberMe ? REMEMBERED_SESSION_DURATION_MS : SESSION_DURATION_MS));
  const sessionId = randomUUID();
  await AuthSession.create({ sessionId, userId: user._id, expiresAt });
  const token = jwt.sign({ sub: user._id.toString(), sid: sessionId }, authSecret(), {
    expiresIn: Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    issuer: 'legal-case-advisor',
    audience: 'legal-case-advisor-web',
  });
  res.cookie(SESSION_COOKIE, token, cookieOptions(expiresAt.getTime() - Date.now()));
}

function databaseReady(res: Response) {
  if (mongoose.connection.readyState === 1) return true;
  res.status(503).json({ error: 'Authentication service is temporarily unavailable' });
  return false;
}

router.post('/register', authLimiter, async (req: Request, res: Response) => {
  if (!databaseReady(res)) return;
  const { fullName, email, phone, password, confirmPassword, agreeToTerms } = req.body || {};
  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) {
    return res.status(400).json({ error: 'Enter a name between 2 and 120 characters.' });
  }
  if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (typeof phone !== 'string' || !/^[+()\-\s\d]{7,30}$/.test(phone.trim()) || phone.replace(/\D/g, '').length < 7) {
    return res.status(400).json({ error: 'Enter a valid phone number.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: 'Use at least 10 characters with upper- and lowercase letters, a number, and a symbol.' });
  }
  if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  if (agreeToTerms !== true) return res.status(400).json({ error: 'Please agree to the terms and conditions.' });

  try {
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: await bcrypt.hash(password, 12),
      role: 'user',
    });
    return res.status(201).json({ success: true, message: 'Account created. Please sign in.' });
  } catch (error) {
    if (error instanceof mongoose.Error && error.name === 'MongoServerError' && (error as mongoose.mongo.MongoServerError).code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('[Registration Error]', error);
    return res.status(500).json({ error: 'Unable to create your account.' });
  }
});

async function login(req: Request, res: Response, role: 'user' | 'admin') {
  if (!databaseReady(res)) return;
  const { email, password, rememberMe } = req.body || {};
  if (!validEmail(email) || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ error: 'Enter a valid email and password.' });
  }
  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || user.role !== role || !user.isActive || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    await createSession(user, rememberMe === true, res);
    return res.json({ success: true, user: publicUser(user) });
  } catch (error) {
    console.error('[Login Error]', error);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
}

router.post('/user/login', authLimiter, (req, res) => login(req, res, 'user'));
router.post('/admin/login', authLimiter, (req, res) => login(req, res, 'admin'));

router.post('/logout', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.auth?.sessionId) {
      await AuthSession.updateOne(
        { sessionId: req.auth.sessionId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    res.clearCookie(SESSION_COOKIE, cookieOptions());
    return res.json({ success: true });
  } catch (error) {
    console.error('[Logout Error]', error);
    return res.status(500).json({ error: 'Unable to complete logout.' });
  }
});

router.get('/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.auth?.user });
});

router.post('/forgot-password', authLimiter, async (req: Request, res: Response) => {
  if (!databaseReady(res)) return;
  const response = { success: true, message: 'If an account exists for that email, password reset instructions will be sent.' };
  if (!validEmail(req.body?.email)) return res.status(200).json(response);
  try {
    const user = await User.findOne({ email: req.body.email.trim().toLowerCase(), isActive: true });
    if (user) {
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + RESET_DURATION_MS);
      await PasswordReset.deleteMany({ userId: user._id });
      await PasswordReset.create({ userId: user._id, tokenHash: hashToken(token), expiresAt });
      try {
        await sendPasswordReset(user.email, token);
      } catch (error) {
        console.error('[Password Reset Email Error]', error);
      }
    }
    return res.status(200).json(response);
  } catch (error) {
    console.error('[Forgot Password Error]', error);
    return res.status(500).json({ error: 'Unable to process your request right now.' });
  }
});

router.post('/reset-password', authLimiter, async (req: Request, res: Response) => {
  if (!databaseReady(res)) return;
  const { token, password, confirmPassword } = req.body || {};
  if (typeof token !== 'string' || token.length !== 64 || !/^[a-f0-9]+$/.test(token)) {
    return res.status(400).json({ error: 'This password reset link is invalid or expired.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: 'Use at least 10 characters with upper- and lowercase letters, a number, and a symbol.' });
  }
  if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  try {
    const reset = await PasswordReset.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
    if (!reset) return res.status(400).json({ error: 'This password reset link is invalid or expired.' });
    const passwordHash = await bcrypt.hash(password, 12);
    await User.updateOne({ _id: reset.userId }, { $set: { password: passwordHash } });
    await Promise.all([
      PasswordReset.deleteMany({ userId: reset.userId }),
      AuthSession.updateMany({ userId: reset.userId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
    ]);
    return res.json({ success: true, message: 'Password reset successfully. Please sign in.' });
  } catch (error) {
    console.error('[Reset Password Error]', error);
    return res.status(500).json({ error: 'Unable to reset your password right now.' });
  }
});

export default router;
