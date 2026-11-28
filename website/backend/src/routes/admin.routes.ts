import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  buildFormattedSupportReply,
  canTransitionContract,
  matchesAllTokens,
  tokenizeArabicQuery,
  type VendorLifecycleStatus,
} from '@syndicate/shared';
import {
  assertGovernorateAccess,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.service.js';
import { ENV } from '../config/env.js';

const contractDecisionSchema = z.object({
  decision: z.enum(['LIVE', 'NEEDS_CORRECTION', 'REJECTED', 'SUSPENDED']),
  reason: z.string().min(3).max(600),
});

const offerChangeDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().min(3).max(500),
});

export function createAdminRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get(
    '/admin/stats',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'CONTRACT_REVIEWER', 'COMMITTEE_EDITOR', 'SUPPORT_AGENT'),
    (req: AuthenticatedRequest, res) => {
      const govId = req.user!.role === 'GOVERNORATE_ADMIN' ? req.user!.governorateId : null;
      const liveVendors = (
        db
          .prepare(
            `SELECT COUNT(DISTINCT v.id) as c FROM vendors v
             JOIN vendor_branches vb ON vb.vendor_id = v.id
             WHERE v.is_published = 1 AND v.lifecycle_status = 'LIVE' AND (? IS NULL OR vb.governorate_id = ?)`
          )
          .get(govId, govId) as { c: number }
      ).c;
      const pendingContracts = (
        db.prepare("SELECT COUNT(*) as c FROM contracts WHERE status = 'UNDER_REVIEW'").get() as { c: number }
      ).c;
      const pendingFamily = (
        db
          .prepare(
            `SELECT COUNT(*) as c FROM family_verifications fv
             JOIN family_members fm ON fm.id = fv.family_member_id
             JOIN members m ON m.id = fm.member_id
             WHERE fv.status = 'PENDING' AND (? IS NULL OR m.governorate_id = ?)`
          )
          .get(govId, govId) as { c: number }
      ).c;
      const openComplaints = (
        db
          .prepare(
            "SELECT COUNT(*) as c FROM complaints WHERE status IN ('OPEN', 'IN_PROGRESS') AND (? IS NULL OR governorate_id = ?)"
          )
          .get(govId, govId) as { c: number }
      ).c;

      res.json({
        stats: { liveVendors, pendingContracts, pendingFamily, openComplaints },
        note: 'إحصائيات تشغيلية مجمعة خادميًا وفق النطاق المصرح به.',
      });
    }
  );

  // Contract Reviewer Workbench
  router.get(
    '/admin/contracts',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'CONTRACT_REVIEWER'),
    (req: AuthenticatedRequest, res) => {
      const govFilter = req.user!.role === 'GOVERNORATE_ADMIN' ? req.user!.governorateId : null;
      const contracts = db
        .prepare(
          `SELECT c.*, v.vendor_code, v.trade_name, v.legal_name, v.sector, v.lifecycle_status, v.is_published,
                  v.commercial_register_no, v.tax_card_no, v.contact_phone, sc.name_ar as category_name
           FROM contracts c
           JOIN vendors v ON v.id = c.vendor_id
           JOIN service_categories sc ON sc.id = v.category_id
           ORDER BY CASE WHEN c.status = 'UNDER_REVIEW' THEN 0 ELSE 1 END, c.id DESC`
        )
        .all() as Array<Record<string, unknown>>;

      const filtered: Array<Record<string, unknown>> = [];
      for (const c of contracts) {
        const branches = db
          .prepare(
            `SELECT vb.*, g.name_ar as governorate_name, l.name_ar as locality_name
             FROM vendor_branches vb
             JOIN governorates g ON g.id = vb.governorate_id
             JOIN localities l ON l.id = vb.locality_id
             WHERE vb.vendor_id = ?`
          )
          .all(c.vendor_id as number) as Array<Record<string, unknown>>;

        if (govFilter && !branches.some((b) => b.governorate_id === govFilter)) continue;

        const offers = db.prepare('SELECT * FROM offers WHERE vendor_id = ?').all(c.vendor_id as number);
        const decisions = db
          .prepare(
            'SELECT rd.*, u.full_name as reviewer_name FROM review_decisions rd JOIN users u ON u.id = rd.reviewer_user_id WHERE rd.contract_id = ? ORDER BY rd.id DESC'
          )
          .all(c.id as number);
        filtered.push({ ...c, branches, offers, decisions });
      }
      res.json({ contracts: filtered });
    }
  );

  router.post(
    '/admin/contracts/:contractId/decisions',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'CONTRACT_REVIEWER', 'GOVERNORATE_ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const contractId = Number(req.params.contractId);
      const parsed = contractDecisionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }

      const contract = db.prepare('SELECT * FROM contracts WHERE id = ?').get(contractId) as
        | { id: number; vendor_id: number; status: VendorLifecycleStatus }
        | undefined;
      if (!contract) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }

      const branches = db
        .prepare('SELECT governorate_id FROM vendor_branches WHERE vendor_id = ?')
        .all(contract.vendor_id) as Array<{ governorate_id: number }>;

      if (req.user!.role === 'GOVERNORATE_ADMIN') {
        const allInScope = branches.length > 0 && branches.every((b) => b.governorate_id === req.user!.governorateId);
        if (!allInScope) {
          assertGovernorateAccess(db, req.user!, branches[0]?.governorate_id ?? null, 'CONTRACT_DECISION_OUT_OF_SCOPE');
          res.status(403).json({
            error: 'SCOPE_FORBIDDEN',
            message: 'العقد يشمل فروعاً خارج نطاق محافظتك؛ يتطلب مراجعاً مركزياً أو مدير عام المنظومة',
          });
          return;
        }
      }

      const targetStatus = parsed.data.decision;
      if (!canTransitionContract(contract.status, targetStatus)) {
        res.status(409).json({
          error: 'INVALID_STATE_TRANSITION',
          message: `لا يمكن الانتقال من الحالة ${contract.status} إلى ${targetStatus}`,
          from: contract.status,
          to: targetStatus,
        });
        return;
      }

      const decisionLabel = targetStatus === 'LIVE' ? 'APPROVED' : targetStatus;
      const isPublished = targetStatus === 'LIVE' ? 1 : 0;

      db.exec('BEGIN TRANSACTION;');
      try {
        db.prepare(
          `UPDATE contracts SET status = ?, approved_at = CASE WHEN ? = 'LIVE' THEN datetime('now') ELSE approved_at END WHERE id = ?`
        ).run(targetStatus, targetStatus, contractId);

        db.prepare(
          "UPDATE vendors SET lifecycle_status = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(targetStatus, isPublished, contract.vendor_id);

        if (targetStatus === 'LIVE') {
          db.prepare("UPDATE offers SET status = 'LIVE' WHERE vendor_id = ?").run(contract.vendor_id);
        } else if (targetStatus === 'SUSPENDED' || targetStatus === 'REJECTED') {
          db.prepare("UPDATE offers SET status = 'SUSPENDED' WHERE vendor_id = ?").run(contract.vendor_id);
        }

        db.prepare(
          'INSERT INTO review_decisions (contract_id, reviewer_user_id, decision, reason_text) VALUES (?, ?, ?, ?)'
        ).run(contractId, req.user!.sub, decisionLabel, parsed.data.reason.trim());

        writeAuditLog(db, {
          actorUserId: req.user!.sub,
          actorRole: req.user!.role,
          action: `CONTRACT_${decisionLabel}`,
          entityType: 'CONTRACT',
          entityId: contractId,
          governorateId: branches[0]?.governorate_id ?? null,
          outcome: 'SUCCESS',
          metadata: { vendorId: contract.vendor_id, reason: parsed.data.reason },
        });

        db.exec('COMMIT;');
        res.json({
          contractId,
          status: targetStatus,
          isPublished: Boolean(isPublished),
          message: targetStatus === 'LIVE' ? 'تم اعتماد العقد ونشر المورد وفروعه للجمهور تلقائياً' : 'تم تسجيل قرار المراجعة',
        });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  );

  // Offer Change Requests Review
  router.get(
    '/admin/offer-changes',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'CONTRACT_REVIEWER'),
    (_req, res) => {
      const rows = db
        .prepare(
          `SELECT ocr.*, o.service_code, o.service_name as current_service_name, o.discount_percent as current_discount_percent,
                  v.trade_name as vendor_name
           FROM offer_change_requests ocr
           JOIN offers o ON o.id = ocr.offer_id
           JOIN vendors v ON v.id = ocr.vendor_id
           ORDER BY CASE WHEN ocr.status = 'UNDER_REVIEW' THEN 0 ELSE 1 END, ocr.id DESC`
        )
        .all();
      res.json({ changeRequests: rows });
    }
  );

  router.post(
    '/admin/offer-changes/:id/decision',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'CONTRACT_REVIEWER'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const parsed = offerChangeDecisionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }
      const cr = db.prepare('SELECT * FROM offer_change_requests WHERE id = ?').get(id) as
        | {
            id: number;
            offer_id: number;
            proposed_service_name: string;
            proposed_discount_percent: number;
            proposed_terms_ar: string;
            proposed_exclusions_ar: string | null;
            status: string;
          }
        | undefined;
      if (!cr || cr.status !== 'UNDER_REVIEW') {
        res.status(404).json({ error: 'NOT_FOUND_OR_ALREADY_REVIEWED' });
        return;
      }

      db.exec('BEGIN TRANSACTION;');
      try {
        db.prepare(
          "UPDATE offer_change_requests SET status = ?, reviewer_user_id = ?, decision_reason = ?, reviewed_at = datetime('now') WHERE id = ?"
        ).run(parsed.data.decision, req.user!.sub, parsed.data.reason.trim(), id);

        if (parsed.data.decision === 'APPROVED') {
          db.prepare(
            'UPDATE offers SET service_name = ?, discount_percent = ?, terms_ar = ?, exclusions_ar = ? WHERE id = ?'
          ).run(
            cr.proposed_service_name,
            cr.proposed_discount_percent,
            cr.proposed_terms_ar,
            cr.proposed_exclusions_ar,
            cr.offer_id
          );
        }

        writeAuditLog(db, {
          actorUserId: req.user!.sub,
          actorRole: req.user!.role,
          action: `OFFER_CHANGE_${parsed.data.decision}`,
          entityType: 'OFFER_CHANGE_REQUEST',
          entityId: id,
          outcome: 'SUCCESS',
        });
        db.exec('COMMIT;');
        res.json({ status: parsed.data.decision });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  );

  // Instant Quick-Lookup Search + Formatted WhatsApp Reply Preview (FR-SUP-03, FR-SUP-04, AC-17)
  router.get(
    '/admin/search',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'SUPPORT_AGENT', 'CONTRACT_REVIEWER', 'COMMITTEE_EDITOR'),
    (req: AuthenticatedRequest, res) => {
      const started = performance.now();
      const q = String(req.query.q ?? '').trim();
      const govFilter =
        req.user!.role === 'GOVERNORATE_ADMIN'
          ? req.user!.governorateId
          : req.query.governorateId
            ? Number(req.query.governorateId)
            : null;
      const tokens = tokenizeArabicQuery(q);

      const results: Array<{
        type: 'OFFER' | 'EVENT' | 'CAREER_GRANT' | 'TENDER' | 'SOCIAL' | 'LIBRARY';
        typeLabelAr: string;
        id: number;
        title: string;
        subtitle: string;
        governorateName: string;
        localityName: string | null;
        serviceCode: string;
        discountPercent: number | null;
        terms: string;
        whatsappReply: string;
      }> = [];

      // 1. Live Offers + Branches
      const offerRows = db
        .prepare(
          `SELECT o.id, o.service_code, o.service_name, o.discount_percent, o.terms_ar,
                  v.trade_name, sc.name_ar as category_name,
                  vb.branch_name, vb.address_text, vb.phone,
                  g.id as gov_id, g.name_ar as governorate_name, l.name_ar as locality_name
           FROM offers o
           JOIN vendors v ON v.id = o.vendor_id
           JOIN service_categories sc ON sc.id = v.category_id
           JOIN offer_branches ob ON ob.offer_id = o.id
           JOIN vendor_branches vb ON vb.id = ob.branch_id
           JOIN governorates g ON g.id = vb.governorate_id
           JOIN localities l ON l.id = vb.locality_id
           WHERE v.is_published = 1 AND v.lifecycle_status = 'LIVE' AND o.status = 'LIVE' AND vb.is_active = 1
             AND (? IS NULL OR g.id = ?)`
        )
        .all(govFilter, govFilter) as Array<Record<string, unknown>>;

      for (const r of offerRows) {
        const haystack = `${r.service_name} ${r.trade_name} ${r.category_name} ${r.branch_name} ${r.governorate_name} ${r.locality_name} ${r.service_code} ${r.terms_ar}`;
        if (!matchesAllTokens(haystack, tokens)) continue;
        const reply = buildFormattedSupportReply({
          vendorName: String(r.trade_name),
          branchAddress: `${r.branch_name} — ${r.address_text} (${r.locality_name}، ${r.governorate_name})`,
          serviceName: String(r.service_name),
          discountPercent: Number(r.discount_percent),
          terms: String(r.terms_ar),
          serviceCode: String(r.service_code),
          platformUrl: `${ENV.WEB_URL}/#discounts?code=${r.service_code}`,
        });
        results.push({
          type: 'OFFER',
          typeLabelAr: 'عرض / مورد معتمد',
          id: Number(r.id),
          title: `${r.trade_name} — ${r.service_name}`,
          subtitle: `${r.category_name} | ${r.locality_name} — خصم ${r.discount_percent}%`,
          governorateName: String(r.governorate_name),
          localityName: String(r.locality_name),
          serviceCode: String(r.service_code),
          discountPercent: Number(r.discount_percent),
          terms: String(r.terms_ar),
          whatsappReply: reply,
        });
      }

      // 2. Events
      const eventRows = db
        .prepare(
          `SELECT e.*, g.name_ar as governorate_name, l.name_ar as locality_name
           FROM events e
           JOIN governorates g ON g.id = e.governorate_id
           LEFT JOIN localities l ON l.id = e.locality_id
           WHERE e.status = 'PUBLISHED' AND (? IS NULL OR e.governorate_id = ?)`
        )
        .all(govFilter, govFilter) as Array<Record<string, unknown>>;
      for (const e of eventRows) {
        const haystack = `${e.title_ar} ${e.description_ar} ${e.location_text} ${e.governorate_name} ${e.locality_name ?? ''} ندوة دورة فعالية`;
        if (!matchesAllTokens(haystack, tokens)) continue;
        results.push({
          type: 'EVENT',
          typeLabelAr: 'فعالية / ندوة',
          id: Number(e.id),
          title: String(e.title_ar),
          subtitle: `${e.location_text} | ${String(e.starts_at).slice(0, 10)}`,
          governorateName: String(e.governorate_name),
          localityName: e.locality_name ? String(e.locality_name) : null,
          serviceCode: String(e.service_code),
          discountPercent: null,
          terms: String(e.description_ar),
          whatsappReply: `الفعالية: ${e.title_ar} (${e.service_code})\nالمكان: ${e.location_text}\nالموعد: ${String(e.starts_at).slice(0, 16)}\nالتفاصيل: ${ENV.WEB_URL}/#committees`,
        });
      }

      // 3. Careers & Grants
      const careerRows = db
        .prepare(
          `SELECT c.*, g.name_ar as governorate_name
           FROM career_opportunities c JOIN governorates g ON g.id = c.governorate_id
           WHERE c.status = 'PUBLISHED' AND (? IS NULL OR c.governorate_id = ?)`
        )
        .all(govFilter, govFilter) as Array<Record<string, unknown>>;
      for (const c of careerRows) {
        const haystack = `${c.title_ar} ${c.organization_name} ${c.requirements_ar} ${c.governorate_name} وظيفة منحة تدريب تمويل`;
        if (!matchesAllTokens(haystack, tokens)) continue;
        results.push({
          type: 'CAREER_GRANT',
          typeLabelAr: c.opportunity_type === 'GRANT_FUNDING' ? 'منحة / تمويل خارجي' : 'فرصة عمل / تدريب',
          id: Number(c.id),
          title: String(c.title_ar),
          subtitle: `${c.organization_name} | آخر موعد: ${c.deadline_date}`,
          governorateName: String(c.governorate_name),
          localityName: null,
          serviceCode: String(c.service_code),
          discountPercent: null,
          terms: String(c.requirements_ar),
          whatsappReply: `الفرصة: ${c.title_ar} (${c.service_code})\nالجهة: ${c.organization_name}\nآخر موعد للتقديم: ${c.deadline_date}\nرابط التقديم الرسمي: ${c.external_apply_url}`,
        });
      }

      // 4. Social Activities & Trips
      const socialRows = db
        .prepare(
          `SELECT s.*, g.name_ar as governorate_name
           FROM social_activities s JOIN governorates g ON g.id = s.governorate_id
           WHERE s.status = 'PUBLISHED' AND (? IS NULL OR s.governorate_id = ?)`
        )
        .all(govFilter, govFilter) as Array<Record<string, unknown>>;
      for (const s of socialRows) {
        const haystack = `${s.title_ar} ${s.location_text} ${s.terms_ar} ${s.governorate_name} رحلة مصيف تطوع قافلة`;
        if (!matchesAllTokens(haystack, tokens)) continue;
        results.push({
          type: 'SOCIAL',
          typeLabelAr: 'نشاط اجتماعي / رحلة / تطوع',
          id: Number(s.id),
          title: String(s.title_ar),
          subtitle: `${s.location_text} | ${String(s.starts_at).slice(0, 10)}`,
          governorateName: String(s.governorate_name),
          localityName: null,
          serviceCode: String(s.service_code),
          discountPercent: null,
          terms: String(s.terms_ar),
          whatsappReply: `النشاط: ${s.title_ar} (${s.service_code})\nالمكان: ${s.location_text}\nالشروط: ${s.terms_ar}\nالتفاصيل: ${ENV.WEB_URL}/#social`,
        });
      }

      // 5. Tenders
      const tenderRows = db
        .prepare(
          `SELECT t.*, g.name_ar as governorate_name
           FROM tenders_b2b t JOIN governorates g ON g.id = t.governorate_id
           WHERE t.status = 'PUBLISHED' AND (? IS NULL OR t.governorate_id = ?)`
        )
        .all(govFilter, govFilter) as Array<Record<string, unknown>>;
      for (const t of tenderRows) {
        const haystack = `${t.title_ar} ${t.publisher_name} ${t.details_ar} ${t.governorate_name} مناقصة مقاول باطن`;
        if (!matchesAllTokens(haystack, tokens)) continue;
        results.push({
          type: 'TENDER',
          typeLabelAr: 'مناقصة / تعاون B2B',
          id: Number(t.id),
          title: String(t.title_ar),
          subtitle: `${t.publisher_name} | آخر موعد: ${t.deadline_date}`,
          governorateName: String(t.governorate_name),
          localityName: null,
          serviceCode: String(t.service_code),
          discountPercent: null,
          terms: String(t.details_ar),
          whatsappReply: `إعلان: ${t.title_ar} (${t.service_code})\nالجهة: ${t.publisher_name}\nالتواصل: ${t.contact_channel}`,
        });
      }

      const elapsedMs = Math.round((performance.now() - started) * 100) / 100;
      res.json({ query: q, count: results.length, elapsedMs, results });
    }
  );

  router.get(
    '/admin/audit-logs',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const govFilter = req.user!.role === 'GOVERNORATE_ADMIN' ? req.user!.governorateId : null;
      const logs = db
        .prepare(
          `SELECT al.*, u.full_name as actor_name
           FROM audit_logs al
           LEFT JOIN users u ON u.id = al.actor_user_id
           WHERE (? IS NULL OR al.governorate_id = ?)
           ORDER BY al.id DESC LIMIT 100`
        )
        .all(govFilter, govFilter);
      res.json({ logs });
    }
  );

  return router;
}
