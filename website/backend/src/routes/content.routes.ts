import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  assertGovernorateAccess,
  attachOptionalAuth,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.service.js';

const createNewsSchema = z.object({
  committeeId: z.number().int().positive().nullable().optional(),
  governorateId: z.number().int().positive(),
  itemType: z.enum(['NEWS', 'BOARD_DECISION', 'ANNOUNCEMENT', 'ACHIEVEMENT_REPORT']),
  titleAr: z.string().min(4).max(200),
  summaryAr: z.string().min(4).max(400),
  bodyAr: z.string().min(10).max(5000),
});

const complaintSchema = z.object({
  vendorId: z.number().int().positive().optional(),
  branchId: z.number().int().positive().optional(),
  offerId: z.number().int().positive().optional(),
  governorateId: z.number().int().positive().optional(),
  complaintType: z.enum(['DISCOUNT_NON_COMPLIANCE', 'SERVICE_QUALITY', 'SUPPORT_TICKET']),
  descriptionAr: z.string().min(8).max(1000),
});

const suggestionSchema = z.object({
  governorateId: z.number().int().positive(),
  localityId: z.number().int().positive().optional(),
  vendorName: z.string().min(2).max(160),
  sector: z.enum(['MEDICAL', 'COMMERCIAL']),
  phone: z.string().optional(),
  addressText: z.string().optional(),
  notesAr: z.string().optional(),
});

const cvSchema = z.object({
  headlineAr: z.string().min(3).max(200),
  yearsExperience: z.number().int().min(0).max(60),
  skillsCsv: z.string().min(2).max(400),
  summaryAr: z.string().min(10).max(1500),
  isPublicToEmployers: z.boolean(),
});

const expertInquirySchema = z.object({
  subjectAr: z.string().min(4).max(200),
  questionAr: z.string().min(10).max(1500),
});

export function createContentRouter(db: DatabaseSync): Router {
  const router = Router();

  // Committees & Media
  router.get('/committees', (_req, res) => {
    const committees = db
      .prepare('SELECT id, code, name_ar, name_en, description_ar, governorate_id, logo_key, accent_color FROM committees WHERE is_active = 1 ORDER BY id')
      .all() as Array<Record<string, unknown>>;
    const enriched = committees.map((c) => {
      const members = db
        .prepare('SELECT id, full_name, position_ar, division_name FROM committee_members WHERE committee_id = ? ORDER BY display_order, id')
        .all(c.id as number);
      return { ...c, members };
    });
    res.json({ committees: enriched });
  });

  router.get('/news', (req, res) => {
    const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const committeeId = req.query.committeeId ? Number(req.query.committeeId) : null;
    const rows = db
      .prepare(
        `SELECT n.*, c.name_ar as committee_name, c.logo_key, g.name_ar as governorate_name
         FROM news_items n
         LEFT JOIN committees c ON c.id = n.committee_id
         LEFT JOIN governorates g ON g.id = n.governorate_id
         WHERE n.status = 'PUBLISHED'
           AND (? IS NULL OR n.governorate_id = ?)
           AND (? IS NULL OR n.committee_id = ?)
         ORDER BY n.id DESC`
      )
      .all(govId, govId, committeeId, committeeId);
    res.json({ news: rows });
  });

  router.post(
    '/news',
    requireAuth,
    requireRole(db, 'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'COMMITTEE_EDITOR'),
    (req: AuthenticatedRequest, res) => {
      const parsed = createNewsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }
      const d = parsed.data;
      if (!assertGovernorateAccess(db, req.user!, d.governorateId, 'CREATE_NEWS_OUT_OF_SCOPE')) {
        res.status(403).json({ error: 'SCOPE_FORBIDDEN', message: 'لا يمكنك النشر في محافظة خارج نطاق تفويضك (AC-18)' });
        return;
      }
      if (req.user!.role === 'COMMITTEE_EDITOR' && req.user!.committeeId && d.committeeId !== req.user!.committeeId) {
        res.status(403).json({ error: 'COMMITTEE_SCOPE_FORBIDDEN', message: 'محرر اللجنة مقيد بنشر أخبار لجنته فقط' });
        return;
      }
      const result = db
        .prepare(
          "INSERT INTO news_items (committee_id, governorate_id, item_type, title_ar, summary_ar, body_ar, status, author_user_id) VALUES (?, ?, ?, ?, ?, ?, 'PUBLISHED', ?)"
        )
        .run(d.committeeId ?? null, d.governorateId, d.itemType, d.titleAr, d.summaryAr, d.bodyAr, req.user!.sub);

      writeAuditLog(db, {
        actorUserId: req.user!.sub,
        actorRole: req.user!.role,
        action: 'NEWS_PUBLISHED',
        entityType: 'NEWS',
        entityId: Number(result.lastInsertRowid),
        governorateId: d.governorateId,
        outcome: 'SUCCESS',
      });
      res.status(201).json({ id: Number(result.lastInsertRowid) });
    }
  );

  // Events & Atomic Non-Financial Booking (FR-COM-03, FR-COM-06, AC-21)
  router.get('/events', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
    const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const events = db
      .prepare(
        `SELECT e.*, c.name_ar as committee_name, g.name_ar as governorate_name, l.name_ar as locality_name
         FROM events e
         LEFT JOIN committees c ON c.id = e.committee_id
         JOIN governorates g ON g.id = e.governorate_id
         LEFT JOIN localities l ON l.id = e.locality_id
         WHERE e.status = 'PUBLISHED' AND (? IS NULL OR e.governorate_id = ?)
         ORDER BY e.starts_at ASC`
      )
      .all(govId, govId) as Array<Record<string, unknown>>;

    const memberId = req.user?.memberId ?? null;
    const enriched = events.map((e) => {
      const booked = memberId
        ? Boolean(
            db
              .prepare("SELECT id FROM event_bookings WHERE event_id = ? AND member_id = ? AND status = 'CONFIRMED'")
              .get(e.id as number, memberId)
          )
        : false;
      return { ...e, isBookedByMe: booked };
    });
    res.json({ events: enriched });
  });

  router.post('/events/:id/book', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const eventId = Number(req.params.id);
    const memberId = req.user!.memberId!;
    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const ev = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as
        | { id: number; booking_mode: string; capacity: number | null; booked_count: number; status: string }
        | undefined;
      if (!ev || ev.status !== 'PUBLISHED') {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'EVENT_NOT_FOUND' });
        return;
      }
      if (ev.booking_mode !== 'INTERNAL') {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'EXTERNAL_BOOKING', message: 'الحجز لهذه الفعالية عبر الرابط/القناة الخارجية الموضحة' });
        return;
      }
      const existing = db
        .prepare("SELECT id FROM event_bookings WHERE event_id = ? AND member_id = ? AND status = 'CONFIRMED'")
        .get(eventId, memberId);
      if (existing) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'ALREADY_BOOKED', message: 'تم تأكيد حجزك مسبقاً في هذه الفعالية' });
        return;
      }
      if (ev.capacity !== null && ev.booked_count >= ev.capacity) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'CAPACITY_FULL', message: 'اكتمل العدد المتاح للمقاعد (AC-21)' });
        return;
      }
      db.prepare("INSERT INTO event_bookings (event_id, member_id, status) VALUES (?, ?, 'CONFIRMED')").run(eventId, memberId);
      db.prepare('UPDATE events SET booked_count = booked_count + 1 WHERE id = ?').run(eventId);
      db.exec('COMMIT;');
      res.status(201).json({ booked: true, message: 'تم تأكيد الحجز غير المالي للمقعد بنجاح' });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  // Education & Honor Roll (minor consent protected)
  router.get('/education', (req, res) => {
    const track = req.query.track ? String(req.query.track) : null;
    const resources = db
      .prepare(
        `SELECT * FROM educational_resources
         WHERE status = 'PUBLISHED' AND license_status != 'PENDING_CLEARANCE'
           AND (? IS NULL OR track = ?)
         ORDER BY id DESC`
      )
      .all(track, track);
    const honorRoll = db
      .prepare(
        `SELECT h.*, g.name_ar as governorate_name
         FROM honor_entries h JOIN governorates g ON g.id = h.governorate_id
         WHERE h.status = 'PUBLISHED' AND (h.is_minor = 0 OR h.guardian_consent_verified = 1)
         ORDER BY h.year DESC, h.id DESC`
      )
      .all();
    res.json({ resources, honorRoll });
  });

  // Engineering Digital Library & Ask an Expert
  router.get('/library', (req, res) => {
    const category = req.query.category ? String(req.query.category) : null;
    const divisionId = req.query.divisionId ? Number(req.query.divisionId) : null;
    const resources = db
      .prepare(
        `SELECT lr.*, ed.name_ar as division_name
         FROM library_resources lr
         LEFT JOIN engineering_divisions ed ON ed.id = lr.division_id
         WHERE lr.status = 'PUBLISHED'
           AND (? IS NULL OR lr.category = ?)
           AND (? IS NULL OR lr.division_id = ?)
         ORDER BY lr.id DESC`
      )
      .all(category, category, divisionId, divisionId);
    const experts = db
      .prepare(
        `SELECT e.*, ed.name_ar as division_name, g.name_ar as governorate_name
         FROM experts e
         JOIN engineering_divisions ed ON ed.id = e.division_id
         JOIN governorates g ON g.id = e.governorate_id
         WHERE e.is_active = 1`
      )
      .all();
    res.json({ resources, experts });
  });

  router.post('/experts/:expertId/inquire', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const parsed = expertInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const expertId = Number(req.params.expertId);
    const result = db
      .prepare('INSERT INTO expert_inquiries (expert_id, member_id, subject_ar, question_ar) VALUES (?, ?, ?, ?)')
      .run(expertId, req.user!.memberId!, parsed.data.subjectAr, parsed.data.questionAr);
    res.status(201).json({
      inquiryId: Number(result.lastInsertRowid),
      message: 'تم إرسال استشارتك الفنية للمراجعة والتوجيه للاستشاري المتطوع (FR-LIB-04)',
    });
  });

  // Careers, Grants & Privacy-Controlled CVs
  router.get('/careers', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
    const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const oppType = req.query.type ? String(req.query.type) : null;
    const opportunities = db
      .prepare(
        `SELECT c.*, ed.name_ar as division_name, g.name_ar as governorate_name
         FROM career_opportunities c
         LEFT JOIN engineering_divisions ed ON ed.id = c.division_id
         JOIN governorates g ON g.id = c.governorate_id
         WHERE c.status = 'PUBLISHED'
           AND (? IS NULL OR c.governorate_id = ?)
           AND (? IS NULL OR c.opportunity_type = ?)
         ORDER BY c.id DESC`
      )
      .all(govId, govId, oppType, oppType);

    // Strictly expose ONLY CVs where engineer explicitly opted in (`is_public_to_employers = 1`)
    const publicCvs = db
      .prepare(
        `SELECT cp.id, cp.headline_ar, cp.years_experience, cp.skills_csv, cp.summary_ar,
                u.full_name, ed.name_ar as division_name, g.name_ar as governorate_name
         FROM cv_profiles cp
         JOIN members m ON m.id = cp.member_id
         JOIN users u ON u.id = m.user_id
         JOIN engineering_divisions ed ON ed.id = m.division_id
         JOIN governorates g ON g.id = m.governorate_id
         WHERE cp.is_public_to_employers = 1 AND m.membership_status = 'ACTIVE'`
      )
      .all();

    let myCv = null;
    if (req.user?.memberId) {
      myCv = db.prepare('SELECT * FROM cv_profiles WHERE member_id = ?').get(req.user.memberId) ?? null;
    }

    res.json({ opportunities, publicCvs, myCv });
  });

  router.put('/cv-profile', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const parsed = cvSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const d = parsed.data;
    const memberId = req.user!.memberId!;
    db.prepare(
      `INSERT INTO cv_profiles (member_id, headline_ar, years_experience, skills_csv, summary_ar, is_public_to_employers, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(member_id) DO UPDATE SET
         headline_ar = excluded.headline_ar,
         years_experience = excluded.years_experience,
         skills_csv = excluded.skills_csv,
         summary_ar = excluded.summary_ar,
         is_public_to_employers = excluded.is_public_to_employers,
         updated_at = datetime('now')`
    ).run(memberId, d.headlineAr, d.yearsExperience, d.skillsCsv, d.summaryAr, d.isPublicToEmployers ? 1 : 0);

    res.json({ saved: true, isPublicToEmployers: d.isPublicToEmployers });
  });

  // Tenders & B2B
  router.get('/tenders', (req, res) => {
    const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const postType = req.query.postType ? String(req.query.postType) : null;
    const tenders = db
      .prepare(
        `SELECT t.*, ed.name_ar as division_name, g.name_ar as governorate_name, l.name_ar as locality_name
         FROM tenders_b2b t
         LEFT JOIN engineering_divisions ed ON ed.id = t.division_id
         JOIN governorates g ON g.id = t.governorate_id
         LEFT JOIN localities l ON l.id = t.locality_id
         WHERE t.status = 'PUBLISHED'
           AND (? IS NULL OR t.governorate_id = ?)
           AND (? IS NULL OR t.post_type = ?)
         ORDER BY t.id DESC`
      )
      .all(govId, govId, postType, postType);
    res.json({ tenders });
  });

  // Social & Volunteering
  router.get('/social', attachOptionalAuth, (req: AuthenticatedRequest, res) => {
    const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const rows = db
      .prepare(
        `SELECT s.*, g.name_ar as governorate_name
         FROM social_activities s JOIN governorates g ON g.id = s.governorate_id
         WHERE s.status = 'PUBLISHED' AND (? IS NULL OR s.governorate_id = ?)
         ORDER BY s.starts_at ASC`
      )
      .all(govId, govId) as Array<Record<string, unknown>>;

    const memberId = req.user?.memberId ?? null;
    const activities = rows.map((s) => ({
      ...s,
      isRegisteredByMe: memberId
        ? Boolean(
            db
              .prepare("SELECT id FROM social_registrations WHERE activity_id = ? AND member_id = ? AND status = 'CONFIRMED'")
              .get(s.id as number, memberId)
          )
        : false,
    }));
    res.json({ activities });
  });

  router.post('/social/:id/register', requireAuth, requireRole(db, 'MEMBER'), (req: AuthenticatedRequest, res) => {
    const activityId = Number(req.params.id);
    const companionsCount = Math.min(10, Math.max(0, Number(req.body?.companionsCount ?? 0)));
    const memberId = req.user!.memberId!;
    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const act = db.prepare('SELECT * FROM social_activities WHERE id = ?').get(activityId) as
        | { id: number; capacity: number | null; registered_count: number; status: string }
        | undefined;
      if (!act || act.status !== 'PUBLISHED') {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      const existing = db
        .prepare("SELECT id FROM social_registrations WHERE activity_id = ? AND member_id = ? AND status = 'CONFIRMED'")
        .get(activityId, memberId);
      if (existing) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'ALREADY_REGISTERED', message: 'أنت مسجل بالفعل في هذا النشاط' });
        return;
      }
      if (act.capacity !== null && act.registered_count >= act.capacity) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'CAPACITY_FULL', message: 'اكتمل العدد المتاح' });
        return;
      }
      db.prepare("INSERT INTO social_registrations (activity_id, member_id, companions_count, status) VALUES (?, ?, ?, 'CONFIRMED')").run(
        activityId,
        memberId,
        companionsCount
      );
      db.prepare('UPDATE social_activities SET registered_count = registered_count + 1 WHERE id = ?').run(activityId);
      db.exec('COMMIT;');
      res.status(201).json({ registered: true, message: 'تم تسجيل المشاركة بنجاح' });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  // Complaints & Vendor Suggestions
  router.get('/complaints', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user!.role === 'MEMBER') {
      const rows = db
        .prepare(
          `SELECT c.*, v.trade_name as vendor_name
           FROM complaints c LEFT JOIN vendors v ON v.id = c.vendor_id
           WHERE c.reporter_user_id = ? ORDER BY c.id DESC`
        )
        .all(req.user!.sub);
      res.json({ complaints: rows });
      return;
    }
    if (['SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'SUPPORT_AGENT', 'CONTRACT_REVIEWER'].includes(req.user!.role)) {
      const govFilter = req.user!.role === 'GOVERNORATE_ADMIN' ? req.user!.governorateId : null;
      const rows = db
        .prepare(
          `SELECT c.*, v.trade_name as vendor_name, g.name_ar as governorate_name, u.full_name as reporter_name
           FROM complaints c
           LEFT JOIN vendors v ON v.id = c.vendor_id
           LEFT JOIN governorates g ON g.id = c.governorate_id
           LEFT JOIN users u ON u.id = c.reporter_user_id
           WHERE (? IS NULL OR c.governorate_id = ?)
           ORDER BY c.id DESC`
        )
        .all(govFilter, govFilter);
      res.json({ complaints: rows });
      return;
    }
    res.status(403).json({ error: 'FORBIDDEN' });
  });

  router.post('/complaints', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = complaintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const d = parsed.data;
    const isAgent = ['SUPPORT_AGENT', 'GOVERNORATE_ADMIN', 'SUPER_ADMIN'].includes(req.user!.role);
    const result = db
      .prepare(
        `INSERT INTO complaints (reporter_user_id, logged_by_agent_id, vendor_id, branch_id, offer_id, governorate_id, complaint_type, description_ar)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.sub,
        isAgent ? req.user!.sub : null,
        d.vendorId ?? null,
        d.branchId ?? null,
        d.offerId ?? null,
        d.governorateId ?? req.user!.governorateId ?? null,
        d.complaintType,
        d.descriptionAr
      );
    writeAuditLog(db, {
      actorUserId: req.user!.sub,
      actorRole: req.user!.role,
      action: 'COMPLAINT_CREATED',
      entityType: 'COMPLAINT',
      entityId: Number(result.lastInsertRowid),
      governorateId: d.governorateId ?? req.user!.governorateId,
      outcome: 'SUCCESS',
    });
    res.status(201).json({ id: Number(result.lastInsertRowid), status: 'OPEN' });
  });

  router.post('/vendor-suggestions', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = suggestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const d = parsed.data;
    const result = db
      .prepare(
        `INSERT INTO vendor_suggestions (suggested_by_user_id, governorate_id, locality_id, vendor_name, sector, phone, address_text, notes_ar)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.sub,
        d.governorateId,
        d.localityId ?? null,
        d.vendorName,
        d.sector,
        d.phone ?? null,
        d.addressText ?? null,
        d.notesAr ?? null
      );
    res.status(201).json({ id: Number(result.lastInsertRowid), status: 'NEW' });
  });

  return router;
}
