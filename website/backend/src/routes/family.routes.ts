import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import multer from 'multer';
import { z } from 'zod';
import {
  assertGovernorateAccess,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { savePrivateFile } from '../services/storage.service.js';
import { writeAuditLog } from '../services/audit.service.js';
import { maskNationalId } from '../utils/crypto.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const createFamilySchema = z.object({
  fullName: z.string().min(2).max(160),
  relationship: z.enum(['SPOUSE', 'CHILD', 'PARENT']),
  birthDate: z.string().optional(),
  nationalId: z.string().optional(),
});

const reviewFamilySchema = z.object({
  decision: z.enum(['APPROVED', 'NEEDS_CORRECTION', 'REJECTED']),
  reason: z.string().min(3).max(500),
});

export function createFamilyRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/family', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const memberId = req.user!.memberId;
    if (!memberId) {
      res.status(400).json({ error: 'NO_MEMBER_PROFILE' });
      return;
    }
    const members = db
      .prepare(
        `SELECT fm.id, fm.full_name, fm.relationship, fm.birth_date, fm.national_id_masked, fm.eligibility_status, fm.created_at,
                fv.id as verification_id, fv.status as verification_status, fv.decision_reason, fv.document_file_id,
                dp.id as pass_id, dp.pass_code, dp.status as pass_status
         FROM family_members fm
         LEFT JOIN family_verifications fv ON fv.family_member_id = fm.id
         LEFT JOIN digital_passes dp ON dp.family_member_id = fm.id
         WHERE fm.member_id = ?
         ORDER BY fm.id DESC`
      )
      .all(memberId);
    res.json({ familyMembers: members });
  });

  router.post(
    '/family/verification-requests',
    requireAuth,
    requireRole(db, 'MEMBER'),
    upload.single('document'),
    (req: AuthenticatedRequest, res) => {
      const parsed = createFamilySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'MISSING_DOCUMENT', message: 'يجب إرفاق مستند إثبات القرابة (PDF أو صورة)' });
        return;
      }
      const memberId = req.user!.memberId;
      if (!memberId) {
        res.status(400).json({ error: 'NO_MEMBER_PROFILE' });
        return;
      }

      let fileInfo: { fileId: number; storagePath: string };
      try {
        fileInfo = savePrivateFile(db, {
          ownerUserId: req.user!.sub,
          category: 'kinship',
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          buffer: req.file.buffer,
        });
      } catch (err) {
        res.status(400).json({ error: 'INVALID_FILE', message: (err as Error).message });
        return;
      }

      const d = parsed.data;
      const maskedNat = d.nationalId ? maskNationalId(d.nationalId) : null;

      db.exec('BEGIN TRANSACTION;');
      try {
        const famId = Number(
          db
            .prepare(
              `INSERT INTO family_members (member_id, full_name, relationship, birth_date, national_id_masked, eligibility_status)
               VALUES (?, ?, ?, ?, ?, 'PENDING')`
            )
            .run(memberId, d.fullName.trim(), d.relationship, d.birthDate ?? null, maskedNat)
            .lastInsertRowid
        );

        const verId = Number(
          db
            .prepare(
              "INSERT INTO family_verifications (family_member_id, document_file_id, status) VALUES (?, ?, 'PENDING')"
            )
            .run(famId, fileInfo.fileId).lastInsertRowid
        );

        writeAuditLog(db, {
          actorUserId: req.user!.sub,
          actorRole: req.user!.role,
          action: 'FAMILY_VERIFICATION_SUBMITTED',
          entityType: 'FAMILY_VERIFICATION',
          entityId: verId,
          governorateId: req.user!.governorateId,
          outcome: 'SUCCESS',
        });

        db.exec('COMMIT;');
        res.status(201).json({
          familyMemberId: famId,
          verificationId: verId,
          status: 'PENDING',
          message: 'تم إرسال طلب إضافة فرد الأسرة ومستند القرابة للمراجعة النقابية',
        });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  );

  // Admin: List pending/all family verifications scoped by governorate
  router.get(
    '/admin/family-verifications',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const govFilter =
        req.user!.role === 'GOVERNORATE_ADMIN' ? req.user!.governorateId : req.query.governorateId ? Number(req.query.governorateId) : null;

      const rows = db
        .prepare(
          `SELECT fv.id, fv.status, fv.decision_reason, fv.document_file_id, fv.created_at, fv.reviewed_at,
                  fm.id as family_member_id, fm.full_name as family_member_name, fm.relationship, fm.birth_date,
                  m.id as member_id, m.syndicate_number, m.governorate_id,
                  u.full_name as engineer_name, g.name_ar as governorate_name
           FROM family_verifications fv
           JOIN family_members fm ON fm.id = fv.family_member_id
           JOIN members m ON m.id = fm.member_id
           JOIN users u ON u.id = m.user_id
           JOIN governorates g ON g.id = m.governorate_id
           WHERE (? IS NULL OR m.governorate_id = ?)
           ORDER BY CASE WHEN fv.status = 'PENDING' THEN 0 ELSE 1 END, fv.id DESC`
        )
        .all(govFilter, govFilter);

      res.json({ verifications: rows });
    }
  );

  // Admin: Approve / Request correction / Reject family verification (auto-issues independent QR pass on APPROVED)
  router.post(
    '/admin/family-verifications/:id/decision',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const verId = Number(req.params.id);
      const parsed = reviewFamilySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }

      const row = db
        .prepare(
          `SELECT fv.id, fv.family_member_id, m.governorate_id
           FROM family_verifications fv
           JOIN family_members fm ON fm.id = fv.family_member_id
           JOIN members m ON m.id = fm.member_id
           WHERE fv.id = ?`
        )
        .get(verId) as { id: number; family_member_id: number; governorate_id: number } | undefined;

      if (!row) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }

      if (!assertGovernorateAccess(db, req.user!, row.governorate_id, 'FAMILY_VERIFICATION_DECISION')) {
        res.status(403).json({ error: 'SCOPE_FORBIDDEN', message: 'لا يمكنك مراجعة طلبات محافظة خارج نطاق تفويضك' });
        return;
      }

      const { decision, reason } = parsed.data;
      db.exec('BEGIN TRANSACTION;');
      try {
        db.prepare(
          "UPDATE family_verifications SET status = ?, reviewer_user_id = ?, decision_reason = ?, reviewed_at = datetime('now') WHERE id = ?"
        ).run(decision, req.user!.sub, reason.trim(), verId);

        db.prepare('UPDATE family_members SET eligibility_status = ? WHERE id = ?').run(
          decision,
          row.family_member_id
        );

        let issuedPassCode: string | null = null;
        if (decision === 'APPROVED') {
          const existingPass = db
            .prepare('SELECT pass_code FROM digital_passes WHERE family_member_id = ?')
            .get(row.family_member_id) as { pass_code: string } | undefined;
          if (!existingPass) {
            issuedPassCode = `PASS-F-${row.family_member_id}-${Date.now().toString(36).toUpperCase()}`;
            db.prepare(
              "INSERT INTO digital_passes (pass_code, holder_type, family_member_id, status) VALUES (?, 'FAMILY_MEMBER', ?, 'ACTIVE')"
            ).run(issuedPassCode, row.family_member_id);
          } else {
            issuedPassCode = existingPass.pass_code;
            db.prepare("UPDATE digital_passes SET status = 'ACTIVE', revoked_at = NULL WHERE family_member_id = ?").run(
              row.family_member_id
            );
          }
        } else {
          db.prepare(
            "UPDATE digital_passes SET status = 'REVOKED', revoked_at = datetime('now'), revoke_reason = ? WHERE family_member_id = ?"
          ).run(reason.trim(), row.family_member_id);
        }

        writeAuditLog(db, {
          actorUserId: req.user!.sub,
          actorRole: req.user!.role,
          action: `FAMILY_VERIFICATION_${decision}`,
          entityType: 'FAMILY_VERIFICATION',
          entityId: verId,
          governorateId: row.governorate_id,
          outcome: 'SUCCESS',
          metadata: { reason },
        });

        db.exec('COMMIT;');
        res.json({
          status: decision,
          issuedPassCode,
          message:
            decision === 'APPROVED'
              ? 'تم اعتماد فرد الأسرة وإصدار بطاقة رقمية مستقلة له'
              : 'تم تسجيل قرار المراجعة بنجاح',
        });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  );

  return router;
}
