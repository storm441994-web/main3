import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ENV } from '../config/env.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.service.js';

export function createFilesRouter(db: DatabaseSync): Router {
  const router = Router();

  // Strictly authenticated & authorized private file download (prevents IDOR AC-19)
  router.get('/files/private/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const fileId = Number(req.params.id);
    const file = db
      .prepare('SELECT * FROM file_assets WHERE id = ?')
      .get(fileId) as
      | {
          id: number;
          owner_user_id: number | null;
          category: string;
          original_name: string;
          mime_type: string;
          storage_path: string;
        }
      | undefined;

    if (!file) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }

    const user = req.user!;
    let authorized = file.owner_user_id === user.sub;

    if (!authorized && user.role === 'SUPER_ADMIN') {
      authorized = true;
    } else if (!authorized && user.role === 'CONTRACT_REVIEWER' && (file.category === 'contracts' || file.category === 'contract_signed')) {
      authorized = true;
    } else if (!authorized && user.role === 'GOVERNORATE_ADMIN' && file.category === 'kinship') {
      // Check if kinship document belongs to a member in this Governorate Admin's scope
      const match = db
        .prepare(
          `SELECT m.governorate_id
           FROM family_verifications fv
           JOIN family_members fm ON fm.id = fv.family_member_id
           JOIN members m ON m.id = fm.member_id
           WHERE fv.document_file_id = ?`
        )
        .get(fileId) as { governorate_id: number } | undefined;
      if (match && match.governorate_id === user.governorateId) {
        authorized = true;
      }
    }

    if (!authorized) {
      writeAuditLog(db, {
        actorUserId: user.sub,
        actorRole: user.role,
        action: 'PRIVATE_FILE_ACCESS_DENIED',
        entityType: 'FILE_ASSET',
        entityId: fileId,
        governorateId: user.governorateId,
        outcome: 'DENIED',
      });
      res.status(403).json({ error: 'FORBIDDEN', message: 'غير مصرح لك بالاطلاع على هذا المستند الخاص (AC-19)' });
      return;
    }

    const absPath = path.resolve(ENV.STORAGE_ROOT, file.storage_path);
    const storageBase = path.resolve(ENV.STORAGE_ROOT);
    if (!absPath.startsWith(storageBase) || !fs.existsSync(absPath)) {
      res.status(404).json({ error: 'FILE_MISSING' });
      return;
    }

    writeAuditLog(db, {
      actorUserId: user.sub,
      actorRole: user.role,
      action: 'PRIVATE_FILE_ACCESSED',
      entityType: 'FILE_ASSET',
      entityId: fileId,
      governorateId: user.governorateId,
      outcome: 'SUCCESS',
    });

    res.setHeader('Content-Type', file.mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_name)}"`);
    fs.createReadStream(absPath).pipe(res);
  });

  return router;
}
