import type { DatabaseSync } from 'node:sqlite';

export function writeAuditLog(
  db: DatabaseSync,
  params: {
    actorUserId: number | null;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    governorateId?: number | null;
    outcome: 'SUCCESS' | 'DENIED' | 'FAILED';
    metadata?: Record<string, unknown>;
  }
): void {
  const stmt = db.prepare(`
    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, governorate_id, outcome, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    params.actorUserId,
    params.actorRole,
    params.action,
    params.entityType,
    params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
    params.governorateId ?? null,
    params.outcome,
    params.metadata ? JSON.stringify(params.metadata) : null
  );
}
