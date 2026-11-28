import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { ADMIN_ROLES, type RoleCode } from '@syndicate/shared';
import {
  generateTotpCode,
  hashNationalId,
  hashPassword,
  maskNationalId,
  signJwt,
  verifyPassword,
  verifyTotpCode,
} from '../utils/crypto.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.service.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  mfaCode: z.string().optional(),
});

const registerMemberSchema = z.object({
  fullName: z.string().min(3).max(120),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(8).max(100),
  syndicateNumber: z.string().min(3).max(64),
  nationalId: z.string().regex(/^\d{14}$/, 'الرقم القومي يجب أن يتكون من 14 رقماً'),
  divisionId: z.number().int().positive(),
  governorateId: z.number().int().positive(),
  localityId: z.number().int().positive().optional(),
  addressText: z.string().min(4).max(240),
});

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/divisions', (_req, res) => {
    const divisions = db.prepare('SELECT id, code, name_ar, name_en FROM engineering_divisions ORDER BY id').all();
    res.json({ divisions });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }

    const { email, password, mfaCode } = parsed.data;
    const user = db
      .prepare('SELECT id, email, phone, full_name, password_hash, role_code, mfa_enabled, mfa_secret, status FROM users WHERE email = ?')
      .get(email.toLowerCase().trim()) as
      | {
          id: number;
          email: string;
          phone: string;
          full_name: string;
          password_hash: string;
          role_code: RoleCode;
          mfa_enabled: number;
          mfa_secret: string | null;
          status: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      writeAuditLog(db, {
        actorUserId: user?.id ?? null,
        actorRole: user?.role_code ?? null,
        action: 'LOGIN_FAILED',
        entityType: 'USER',
        entityId: email,
        outcome: 'FAILED',
      });
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'بيانات الدخول غير صحيحة' });
      return;
    }

    if (user.status !== 'ACTIVE') {
      res.status(403).json({ error: 'ACCOUNT_INACTIVE', message: 'الحساب غير نشط حالياً' });
      return;
    }

    const isAdmin = ADMIN_ROLES.includes(user.role_code);
    let mfaVerified = !isAdmin;
    if (isAdmin && user.mfa_enabled && user.mfa_secret) {
      if (!mfaCode) {
        // Return MFA challenge without exposing the secret
        res.status(200).json({
          mfaRequired: true,
          message: 'يرجى إدخال رمز التحقق الإداري (MFA / TOTP)',
        });
        return;
      }
      if (!verifyTotpCode(user.mfa_secret, mfaCode)) {
        writeAuditLog(db, {
          actorUserId: user.id,
          actorRole: user.role_code,
          action: 'MFA_FAILED',
          entityType: 'USER',
          entityId: user.id,
          outcome: 'FAILED',
        });
        res.status(401).json({ error: 'INVALID_MFA', message: 'رمز التحقق (MFA) غير صحيح أو منتهي الصلاحية' });
        return;
      }
      mfaVerified = true;
    }

    const assignment = db
      .prepare('SELECT governorate_id, committee_id, vendor_id FROM role_assignments WHERE user_id = ? LIMIT 1')
      .get(user.id) as { governorate_id: number | null; committee_id: number | null; vendor_id: number | null } | undefined;

    const member = db
      .prepare('SELECT id, governorate_id FROM members WHERE user_id = ?')
      .get(user.id) as { id: number; governorate_id: number } | undefined;

    const vendor = db
      .prepare('SELECT id FROM vendors WHERE owner_user_id = ? LIMIT 1')
      .get(user.id) as { id: number } | undefined;

    const token = signJwt({
      sub: user.id,
      email: user.email,
      role: user.role_code,
      governorateId: assignment?.governorate_id ?? member?.governorate_id ?? null,
      committeeId: assignment?.committee_id ?? null,
      vendorId: assignment?.vendor_id ?? vendor?.id ?? null,
      memberId: member?.id ?? null,
      mfaVerified,
    });

    writeAuditLog(db, {
      actorUserId: user.id,
      actorRole: user.role_code,
      action: 'LOGIN_SUCCESS',
      entityType: 'USER',
      entityId: user.id,
      governorateId: assignment?.governorate_id ?? member?.governorate_id ?? null,
      outcome: 'SUCCESS',
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        role: user.role_code,
        governorateId: assignment?.governorate_id ?? member?.governorate_id ?? null,
        committeeId: assignment?.committee_id ?? null,
        vendorId: assignment?.vendor_id ?? vendor?.id ?? null,
        memberId: member?.id ?? null,
      },
    });
  });

  // Helper endpoint ONLY in non-production for demo MFA verification walkthrough
  router.get('/demo-totp-hint', (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    const email = String(req.query.email ?? '');
    const user = db
      .prepare('SELECT mfa_secret, role_code FROM users WHERE email = ?')
      .get(email) as { mfa_secret: string | null; role_code: string } | undefined;
    if (!user?.mfa_secret) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({
      isDemoHint: true,
      currentTotpCode: generateTotpCode(user.mfa_secret),
      notice: 'متاح لبيئة التطوير والتجربة فقط؛ في الإنتاج يُقرأ الرمز من تطبيق المصادقة الخاص بالموظف.',
    });
  });

  router.post('/register-member', (req, res) => {
    const parsed = registerMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const data = parsed.data;
    const natHash = hashNationalId(data.nationalId);
    const natMasked = maskNationalId(data.nationalId);

    const dup = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(data.email.toLowerCase().trim());
    if (dup) {
      res.status(409).json({ error: 'EMAIL_EXISTS', message: 'البريد الإلكتروني مسجل مسبقاً' });
      return;
    }

    const dupMember = db
      .prepare('SELECT id FROM members WHERE syndicate_number = ? OR national_id_hash = ?')
      .get(data.syndicateNumber.trim(), natHash);
    if (dupMember) {
      res.status(409).json({ error: 'MEMBER_EXISTS', message: 'رقم القيد أو الرقم القومي مسجل مسبقاً' });
      return;
    }

    // Check against Safe Demo Syndicate Registry (FR-ID-04, AC-02)
    const regMatch = db
      .prepare(
        'SELECT id, membership_status FROM syndicate_registry_demo WHERE syndicate_number = ? AND national_id_hash = ?'
      )
      .get(data.syndicateNumber.trim(), natHash) as { id: number; membership_status: string } | undefined;

    const isVerified = Boolean(regMatch && regMatch.membership_status === 'ACTIVE');
    const membershipStatus = isVerified ? 'ACTIVE' : 'PENDING_VERIFICATION';

    db.exec('BEGIN TRANSACTION;');
    try {
      const userId = Number(
        db
          .prepare(
            "INSERT INTO users (email, phone, full_name, password_hash, role_code) VALUES (?, ?, ?, ?, 'MEMBER')"
          )
          .run(data.email.toLowerCase().trim(), data.phone.trim(), data.fullName.trim(), hashPassword(data.password))
          .lastInsertRowid
      );

      const memberId = Number(
        db
          .prepare(
            `INSERT INTO members (user_id, syndicate_number, national_id_hash, national_id_masked, division_id, governorate_id, locality_id, address_text, membership_status, verified_against_registry)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            userId,
            data.syndicateNumber.trim(),
            natHash,
            natMasked,
            data.divisionId,
            data.governorateId,
            data.localityId ?? null,
            data.addressText.trim(),
            membershipStatus,
            isVerified ? 1 : 0
          ).lastInsertRowid
      );

      const roleRow = db.prepare("SELECT id FROM roles WHERE code = 'MEMBER'").get() as { id: number };
      db.prepare('INSERT INTO role_assignments (user_id, role_id, governorate_id) VALUES (?, ?, ?)').run(
        userId,
        roleRow.id,
        data.governorateId
      );

      if (isVerified) {
        db.prepare(
          "INSERT INTO digital_passes (pass_code, holder_type, member_id, status) VALUES (?, 'MEMBER', ?, 'ACTIVE')"
        ).run(`PASS-M-${memberId}-${Date.now().toString(36).toUpperCase()}`, memberId);
      }

      writeAuditLog(db, {
        actorUserId: userId,
        actorRole: 'MEMBER',
        action: 'MEMBER_REGISTERED',
        entityType: 'MEMBER',
        entityId: memberId,
        governorateId: data.governorateId,
        outcome: 'SUCCESS',
        metadata: { verifiedAgainstRegistry: isVerified, membershipStatus },
      });

      db.exec('COMMIT;');

      const token = signJwt({
        sub: userId,
        email: data.email.toLowerCase().trim(),
        role: 'MEMBER',
        governorateId: data.governorateId,
        committeeId: null,
        vendorId: null,
        memberId,
        mfaVerified: true,
      });

      res.status(201).json({
        token,
        verifiedAgainstRegistry: isVerified,
        membershipStatus,
        message: isVerified
          ? 'تم التحقق من العضوية وتفعيل البطاقة الرقمية بنجاح'
          : 'تم تسجيل الحساب وبانتظار مطابقة السجل النقابي لتفعيل البطاقة الرقمية (AC-02)',
      });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = db
      .prepare('SELECT id, email, phone, full_name, role_code, status, created_at FROM users WHERE id = ?')
      .get(req.user!.sub) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    let memberProfile: Record<string, unknown> | null = null;
    if (req.user!.memberId) {
      memberProfile =
        (db
          .prepare(
            `SELECT m.id, m.syndicate_number, m.national_id_masked, m.address_text, m.membership_status, m.verified_against_registry,
                    g.name_ar as governorate_name, l.name_ar as locality_name, d.name_ar as division_name,
                    m.governorate_id, m.locality_id, m.division_id
             FROM members m
             JOIN governorates g ON g.id = m.governorate_id
             LEFT JOIN localities l ON l.id = m.locality_id
             JOIN engineering_divisions d ON d.id = m.division_id
             WHERE m.id = ?`
          )
          .get(req.user!.memberId) as Record<string, unknown> | undefined) ?? null;
    }
    res.json({ user, memberProfile, scope: req.user });
  });

  return router;
}
