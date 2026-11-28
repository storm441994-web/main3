import crypto from 'node:crypto';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import { z } from 'zod';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { signQrToken } from '../utils/crypto.js';
import { writeAuditLog } from '../services/audit.service.js';

const activatePassSchema = z.object({
  passId: z.number().int().positive(),
  offerId: z.number().int().positive().optional(),
});

export function createPassesRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/passes', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const memberId = req.user!.memberId;
    if (!memberId) {
      res.status(400).json({ error: 'NO_MEMBER_PROFILE' });
      return;
    }

    const memberPass = db
      .prepare(
        `SELECT dp.id, dp.pass_code, dp.holder_type, dp.status, dp.issued_at,
                u.full_name as holder_name, 'ENGINEER' as relationship,
                m.syndicate_number, m.membership_status, d.name_ar as division_name, g.name_ar as governorate_name
         FROM digital_passes dp
         JOIN members m ON m.id = dp.member_id
         JOIN users u ON u.id = m.user_id
         JOIN engineering_divisions d ON d.id = m.division_id
         JOIN governorates g ON g.id = m.governorate_id
         WHERE dp.member_id = ?`
      )
      .all(memberId);

    const familyPasses = db
      .prepare(
        `SELECT dp.id, dp.pass_code, dp.holder_type, dp.status, dp.issued_at,
                fm.full_name as holder_name, fm.relationship, fm.eligibility_status,
                m.syndicate_number, m.membership_status, g.name_ar as governorate_name
         FROM digital_passes dp
         JOIN family_members fm ON fm.id = dp.family_member_id
         JOIN members m ON m.id = fm.member_id
         JOIN governorates g ON g.id = m.governorate_id
         WHERE fm.member_id = ? AND fm.eligibility_status = 'APPROVED'`
      )
      .all(memberId);

    res.json({ passes: [...memberPass, ...familyPasses] });
  });

  router.post('/passes/activate', requireAuth, requireRole(db, 'MEMBER'), async (req: AuthenticatedRequest, res) => {
    const parsed = activatePassSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const { passId, offerId } = parsed.data;
    const memberId = req.user!.memberId!;

    const pass = db
      .prepare(
        `SELECT dp.id, dp.pass_code, dp.holder_type, dp.status,
                COALESCE(dp.member_id, fm.member_id) as owner_member_id,
                m.membership_status, fm.eligibility_status
         FROM digital_passes dp
         LEFT JOIN family_members fm ON fm.id = dp.family_member_id
         JOIN members m ON m.id = COALESCE(dp.member_id, fm.member_id)
         WHERE dp.id = ?`
      )
      .get(passId) as
      | {
          id: number;
          pass_code: string;
          holder_type: 'MEMBER' | 'FAMILY_MEMBER';
          status: string;
          owner_member_id: number;
          membership_status: string;
          eligibility_status: string | null;
        }
      | undefined;

    if (!pass || pass.owner_member_id !== memberId) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'البطاقة غير تابعة لحسابك' });
      return;
    }

    if (pass.status !== 'ACTIVE' || pass.membership_status !== 'ACTIVE') {
      res.status(403).json({ error: 'PASS_INACTIVE', message: 'البطاقة أو العضوية غير مفعلة حالياً' });
      return;
    }

    if (pass.holder_type === 'FAMILY_MEMBER' && pass.eligibility_status !== 'APPROVED') {
      res.status(403).json({ error: 'FAMILY_NOT_APPROVED', message: 'لم يتم اعتماد أهلية فرد الأسرة بعد' });
      return;
    }

    if (offerId) {
      const offer = db
        .prepare(
          `SELECT o.id, o.status, o.eligible_holders, v.lifecycle_status, v.is_published
           FROM offers o JOIN vendors v ON v.id = o.vendor_id
           WHERE o.id = ?`
        )
        .get(offerId) as
        | { id: number; status: string; eligible_holders: string; lifecycle_status: string; is_published: number }
        | undefined;
      if (!offer || offer.status !== 'LIVE' || offer.lifecycle_status !== 'LIVE' || !offer.is_published) {
        res.status(400).json({ error: 'OFFER_NOT_LIVE', message: 'العرض غير متاح أو غير معتمد حالياً' });
        return;
      }
      if (offer.eligible_holders === 'MEMBER_ONLY' && pass.holder_type !== 'MEMBER') {
        res.status(403).json({ error: 'HOLDER_NOT_ELIGIBLE', message: 'هذا العرض مخصص للمهندس العضو فقط وفق شروط التعاقد' });
        return;
      }
    }

    const jti = crypto.randomUUID();
    const { token, payload } = signQrToken({
      jti,
      passId: pass.id,
      offerId: offerId ?? null,
      holderType: pass.holder_type,
    });

    db.prepare(
      'INSERT INTO qr_tokens (jti, pass_id, offer_id, issued_by_user_id, issued_at, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      jti,
      pass.id,
      offerId ?? null,
      req.user!.sub,
      new Date(payload.iat * 1000).toISOString(),
      new Date(payload.exp * 1000).toISOString(),
      'ACTIVE'
    );

    const qrSvg = await QRCode.toString(token, { type: 'svg', margin: 1, width: 220 });

    writeAuditLog(db, {
      actorUserId: req.user!.sub,
      actorRole: req.user!.role,
      action: 'QR_TOKEN_ACTIVATED',
      entityType: 'DIGITAL_PASS',
      entityId: pass.id,
      governorateId: req.user!.governorateId,
      outcome: 'SUCCESS',
      metadata: { offerId: offerId ?? null },
    });

    res.json({
      qrToken: token,
      qrSvg,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      ttlSeconds: payload.exp - payload.iat,
      policyNote: 'رمز تحقق قصير الأجل خالٍ من الرقم القومي (سياسة مقترحة بانتظار الاعتماد - GAP-03)',
    });
  });

  return router;
}
