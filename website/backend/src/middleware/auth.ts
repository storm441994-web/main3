import type { Request, Response, NextFunction } from 'express';
import { ADMIN_ROLES, type RoleCode } from '@syndicate/shared';
import { verifyJwt, type AuthTokenPayload } from '../utils/crypto.js';
import type { DatabaseSync } from 'node:sqlite';
import { writeAuditLog } from '../services/audit.service.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export function attachOptionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const payload = verifyJwt(header.slice(7));
    if (payload) {
      req.user = payload;
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'يجب تسجيل الدخول للوصول إلى هذه الخدمة' });
    return;
  }
  const payload = verifyJwt(header.slice(7));
  if (!payload) {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'انتهت صلاحية الجلسة أو أن الرمز غير صالح' });
    return;
  }
  req.user = payload;
  next();
}

export function requireRole(db: DatabaseSync, ...allowedRoles: RoleCode[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'يجب تسجيل الدخول أولاً' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      writeAuditLog(db, {
        actorUserId: req.user.sub,
        actorRole: req.user.role,
        action: 'ACCESS_DENIED_ROLE',
        entityType: 'ENDPOINT',
        entityId: req.originalUrl,
        governorateId: req.user.governorateId,
        outcome: 'DENIED',
        metadata: { requiredRoles: allowedRoles },
      });
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'ليس لديك الصلاحية اللازمة لتنفيذ هذا الإجراء',
      });
      return;
    }
    if (ADMIN_ROLES.includes(req.user.role) && !req.user.mfaVerified) {
      res.status(403).json({
        error: 'MFA_REQUIRED',
        message: 'يتطلب الوصول الإداري إتمام المصادقة متعددة العوامل (MFA)',
      });
      return;
    }
    next();
  };
}

/**
 * Enforces geographical scope for GOVERNORATE_ADMIN on the server side (BR-07, AC-18).
 */
export function assertGovernorateAccess(
  db: DatabaseSync,
  user: AuthTokenPayload,
  targetGovernorateId: number | null | undefined,
  action: string
): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.role === 'GOVERNORATE_ADMIN') {
    if (!user.governorateId || (targetGovernorateId && targetGovernorateId !== user.governorateId)) {
      writeAuditLog(db, {
        actorUserId: user.sub,
        actorRole: user.role,
        action,
        entityType: 'GOVERNORATE_SCOPE',
        entityId: String(targetGovernorateId ?? 'null'),
        governorateId: user.governorateId,
        outcome: 'DENIED',
      });
      return false;
    }
  }
  return true;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests = 120, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip ?? 'local'}:${req.baseUrl}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة بعد قليل',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

export function clearRateLimitBuckets(): void {
  rateBuckets.clear();
}
