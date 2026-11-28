import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.service.js';

const createLocalitySchema = z.object({
  governorateId: z.number().int().positive(),
  code: z.string().min(2).max(48),
  nameAr: z.string().min(2).max(120),
  nameEn: z.string().min(2).max(120),
  localityType: z.enum(['CENTER', 'CITY', 'DISTRICT']),
});

export function createGeographyRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/governorates', (_req, res) => {
    const rows = db
      .prepare(
        'SELECT id, code, name_ar, name_en, is_default_anchor, whatsapp_support_number FROM governorates WHERE is_active = 1 ORDER BY is_default_anchor DESC, id ASC'
      )
      .all();
    res.json({ governorates: rows });
  });

  router.get('/localities', (req, res) => {
    const govId = Number(req.query.governorateId);
    if (govId) {
      const rows = db
        .prepare(
          'SELECT id, governorate_id, code, name_ar, name_en, locality_type FROM localities WHERE governorate_id = ? AND is_active = 1 ORDER BY id ASC'
        )
        .all(govId);
      res.json({ localities: rows });
      return;
    }
    const rows = db
      .prepare(
        'SELECT id, governorate_id, code, name_ar, name_en, locality_type FROM localities WHERE is_active = 1 ORDER BY governorate_id, id'
      )
      .all();
    res.json({ localities: rows });
  });

  router.post(
    '/localities',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const parsed = createLocalitySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }
      const d = parsed.data;
      const result = db
        .prepare(
          'INSERT INTO localities (governorate_id, code, name_ar, name_en, locality_type) VALUES (?, ?, ?, ?, ?)'
        )
        .run(d.governorateId, d.code, d.nameAr, d.nameEn, d.localityType);
      writeAuditLog(db, {
        actorUserId: req.user!.sub,
        actorRole: req.user!.role,
        action: 'CREATE_LOCALITY',
        entityType: 'LOCALITY',
        entityId: Number(result.lastInsertRowid),
        governorateId: d.governorateId,
        outcome: 'SUCCESS',
      });
      res.status(201).json({ id: Number(result.lastInsertRowid), ...d });
    }
  );

  return router;
}
