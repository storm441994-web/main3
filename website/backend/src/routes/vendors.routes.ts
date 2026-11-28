import crypto from 'node:crypto';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import multer from 'multer';
import { z } from 'zod';
import {
  canTransitionContract,
  haversineDistanceKm,
  matchesAllTokens,
  tokenizeArabicQuery,
  type VendorLifecycleStatus,
} from '@syndicate/shared';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { generateContractPdfFile, type ContractSnapshot } from '../services/pdf.service.js';
import { savePrivateFile } from '../services/storage.service.js';
import { writeAuditLog } from '../services/audit.service.js';
import { verifyQrTokenSignature } from '../utils/crypto.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const createVendorAppSchema = z.object({
  legalName: z.string().min(3).max(200),
  tradeName: z.string().min(2).max(200),
  sector: z.enum(['MEDICAL', 'COMMERCIAL']),
  categoryId: z.number().int().positive(),
  commercialRegisterNo: z.string().min(3).max(64),
  taxCardNo: z.string().min(3).max(64),
  contactName: z.string().min(2).max(120),
  contactPhone: z.string().min(8).max(24),
  contactEmail: z.string().email(),
  whatsappNumber: z.string().optional(),
  branches: z
    .array(
      z.object({
        governorateId: z.number().int().positive(),
        localityId: z.number().int().positive(),
        branchName: z.string().min(2).max(160),
        addressText: z.string().min(4).max(250),
        phone: z.string().min(7).max(24),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
      })
    )
    .min(1),
  offers: z
    .array(
      z.object({
        serviceName: z.string().min(2).max(200),
        discountPercent: z.number().min(0).max(100),
        termsAr: z.string().min(3).max(500),
        exclusionsAr: z.string().optional(),
        eligibleHolders: z.enum(['ALL', 'MEMBER_ONLY', 'FAMILY_INCLUDED']).default('ALL'),
      })
    )
    .min(1),
});

const offerChangeSchema = z.object({
  proposedServiceName: z.string().min(2).max(200),
  proposedDiscountPercent: z.number().min(0).max(100),
  proposedTermsAr: z.string().min(3).max(500),
  proposedExclusionsAr: z.string().optional(),
});

const verifyPassSchema = z.object({
  qrToken: z.string().min(10),
  branchId: z.number().int().positive(),
  offerId: z.number().int().positive().optional(),
});

export function createVendorsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/categories', (_req, res) => {
    const categories = db.prepare('SELECT id, sector, code, name_ar, name_en, icon_name FROM service_categories ORDER BY id').all();
    res.json({ categories });
  });

  // Public Directory: Strictly LIVE & Published vendors ONLY (BR-03)
  router.get('/vendors', (req, res) => {
    const sector = req.query.sector ? String(req.query.sector) : null;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const governorateId = req.query.governorateId ? Number(req.query.governorateId) : null;
    const localityId = req.query.localityId ? Number(req.query.localityId) : null;
    const q = req.query.q ? String(req.query.q) : '';
    const userLat = req.query.lat ? Number(req.query.lat) : null;
    const userLng = req.query.lng ? Number(req.query.lng) : null;

    const vendors = db
      .prepare(
        `SELECT v.id, v.vendor_code, v.trade_name, v.sector, v.contact_phone, v.whatsapp_number,
                sc.id as category_id, sc.name_ar as category_name, sc.code as category_code
         FROM vendors v
         JOIN service_categories sc ON sc.id = v.category_id
         WHERE v.is_published = 1 AND v.lifecycle_status = 'LIVE'
           AND (? IS NULL OR v.sector = ?)
           AND (? IS NULL OR v.category_id = ?)
         ORDER BY v.id DESC`
      )
      .all(sector, sector, categoryId, categoryId) as Array<Record<string, unknown>>;

    const tokens = tokenizeArabicQuery(q);
    const enriched: Array<Record<string, unknown>> = [];

    for (const v of vendors) {
      const branches = db
        .prepare(
          `SELECT vb.id, vb.branch_name, vb.address_text, vb.phone, vb.latitude, vb.longitude, vb.working_hours,
                  vb.governorate_id, vb.locality_id, g.name_ar as governorate_name, l.name_ar as locality_name
           FROM vendor_branches vb
           JOIN governorates g ON g.id = vb.governorate_id
           JOIN localities l ON l.id = vb.locality_id
           WHERE vb.vendor_id = ? AND vb.is_active = 1
             AND (? IS NULL OR vb.governorate_id = ?)
             AND (? IS NULL OR vb.locality_id = ?)`
        )
        .all(v.id as number, governorateId, governorateId, localityId, localityId) as Array<Record<string, unknown>>;

      if (branches.length === 0) continue;

      const offers = db
        .prepare(
          `SELECT id, service_code, service_name, discount_percent, terms_ar, exclusions_ar, eligible_holders, valid_until
           FROM offers
           WHERE vendor_id = ? AND status = 'LIVE'`
        )
        .all(v.id as number) as Array<Record<string, unknown>>;

      if (offers.length === 0) continue;

      const searchHaystack = [
        v.trade_name,
        v.category_name,
        ...branches.map((b) => `${b.branch_name} ${b.governorate_name} ${b.locality_name} ${b.address_text}`),
        ...offers.map((o) => `${o.service_name} ${o.service_code} ${o.terms_ar}`),
      ].join(' ');

      if (!matchesAllTokens(searchHaystack, tokens)) continue;

      let minDistanceKm: number | null = null;
      const branchesWithDist = branches.map((b) => {
        let distanceKm: number | null = null;
        if (userLat !== null && userLng !== null && typeof b.latitude === 'number' && typeof b.longitude === 'number') {
          distanceKm = haversineDistanceKm(userLat, userLng, b.latitude, b.longitude);
          if (minDistanceKm === null || distanceKm < minDistanceKm) {
            minDistanceKm = distanceKm;
          }
        }
        return { ...b, distanceKm };
      });

      const maxDiscount = Math.max(...offers.map((o) => Number(o.discount_percent)));
      enriched.push({
        ...v,
        branches: branchesWithDist,
        offers,
        maxDiscount,
        minDistanceKm,
      });
    }

    if (userLat !== null && userLng !== null) {
      enriched.sort((a, b) => {
        const da = (a.minDistanceKm as number | null) ?? 99999;
        const dbv = (b.minDistanceKm as number | null) ?? 99999;
        return da - dbv;
      });
    }

    res.json({ vendors: enriched });
  });

  router.get('/vendors/:id', (req, res) => {
    const id = Number(req.params.id);
    const vendor = db
      .prepare(
        `SELECT v.id, v.vendor_code, v.trade_name, v.legal_name, v.sector, v.contact_phone, v.whatsapp_number,
                v.lifecycle_status, v.is_published, sc.name_ar as category_name
         FROM vendors v
         JOIN service_categories sc ON sc.id = v.category_id
         WHERE v.id = ? AND v.is_published = 1 AND v.lifecycle_status = 'LIVE'`
      )
      .get(id);
    if (!vendor) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'المورد غير موجود أو غير منشور حالياً' });
      return;
    }
    const branches = db
      .prepare(
        `SELECT vb.*, g.name_ar as governorate_name, l.name_ar as locality_name
         FROM vendor_branches vb
         JOIN governorates g ON g.id = vb.governorate_id
         JOIN localities l ON l.id = vb.locality_id
         WHERE vb.vendor_id = ? AND vb.is_active = 1`
      )
      .all(id);
    const offers = db.prepare("SELECT * FROM offers WHERE vendor_id = ? AND status = 'LIVE'").all(id);
    res.json({ vendor, branches, offers });
  });

  // Vendor Portal: list own applications (including unpublished!)
  router.get('/vendor/my-applications', requireAuth, requireRole(db, 'VENDOR'), (req: AuthenticatedRequest, res) => {
    const vendors = db
      .prepare(
        `SELECT v.*, sc.name_ar as category_name
         FROM vendors v
         JOIN service_categories sc ON sc.id = v.category_id
         WHERE v.owner_user_id = ?
         ORDER BY v.id DESC`
      )
      .all(req.user!.sub) as Array<Record<string, unknown>>;

    const result = vendors.map((v) => {
      const branches = db
        .prepare(
          `SELECT vb.*, g.name_ar as governorate_name, l.name_ar as locality_name
           FROM vendor_branches vb
           JOIN governorates g ON g.id = vb.governorate_id
           JOIN localities l ON l.id = vb.locality_id
           WHERE vb.vendor_id = ?`
        )
        .all(v.id as number);
      const offers = db.prepare('SELECT * FROM offers WHERE vendor_id = ?').all(v.id as number);
      const contracts = db
        .prepare('SELECT * FROM contracts WHERE vendor_id = ? ORDER BY id DESC')
        .all(v.id as number) as Array<Record<string, unknown>>;
      const latestContract = contracts[0] ?? null;
      const decisions = latestContract
        ? db
            .prepare(
              `SELECT rd.*, u.full_name as reviewer_name
               FROM review_decisions rd
               JOIN users u ON u.id = rd.reviewer_user_id
               WHERE rd.contract_id = ?
               ORDER BY rd.id DESC`
            )
            .all(latestContract.id as number)
        : [];
      const changeRequests = db
        .prepare('SELECT * FROM offer_change_requests WHERE vendor_id = ? ORDER BY id DESC')
        .all(v.id as number);
      return { ...v, branches, offers, contracts, decisions, changeRequests };
    });

    res.json({ applications: result });
  });

  // Vendor Step 1 & 2: Register facility + branches + discount matrix (remains unpublished)
  router.post('/vendor/applications', requireAuth, requireRole(db, 'VENDOR'), (req: AuthenticatedRequest, res) => {
    const parsed = createVendorAppSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const d = parsed.data;
    const vendorCode = `VND-${Date.now().toString(36).toUpperCase()}`;

    db.exec('BEGIN TRANSACTION;');
    try {
      const vendorId = Number(
        db
          .prepare(
            `INSERT INTO vendors (owner_user_id, vendor_code, legal_name, trade_name, sector, category_id,
              commercial_register_no, tax_card_no, contact_name, contact_phone, contact_email, whatsapp_number,
              lifecycle_status, is_published)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DATA_COMPLETION', 0)`
          )
          .run(
            req.user!.sub,
            vendorCode,
            d.legalName,
            d.tradeName,
            d.sector,
            d.categoryId,
            d.commercialRegisterNo,
            d.taxCardNo,
            d.contactName,
            d.contactPhone,
            d.contactEmail,
            d.whatsappNumber ?? d.contactPhone
          ).lastInsertRowid
      );

      const branchIds: number[] = [];
      for (const b of d.branches) {
        const bId = Number(
          db
            .prepare(
              `INSERT INTO vendor_branches (vendor_id, governorate_id, locality_id, branch_name, address_text, phone, latitude, longitude)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(vendorId, b.governorateId, b.localityId, b.branchName, b.addressText, b.phone, b.latitude ?? null, b.longitude ?? null)
            .lastInsertRowid
        );
        branchIds.push(bId);
      }

      const tpl = db.prepare('SELECT id FROM contract_templates WHERE is_active = 1 LIMIT 1').get() as { id: number };
      const contractNumber = `CNT-${vendorCode}`;
      const contractId = Number(
        db
          .prepare(
            `INSERT INTO contracts (vendor_id, template_id, contract_number, version_no, status, data_snapshot_json, snapshot_hash)
             VALUES (?, ?, ?, 1, 'DATA_COMPLETION', '{}', '')`
          )
          .run(vendorId, tpl.id, contractNumber).lastInsertRowid
      );

      for (let i = 0; i < d.offers.length; i++) {
        const o = d.offers[i];
        const serviceCode = `${d.sector === 'MEDICAL' ? 'MED' : 'COM'}-${vendorId}-${i + 1}`;
        const oId = Number(
          db
            .prepare(
              `INSERT INTO offers (vendor_id, contract_id, service_code, service_name, discount_percent, terms_ar, exclusions_ar, eligible_holders, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT')`
            )
            .run(vendorId, contractId, serviceCode, o.serviceName, o.discountPercent, o.termsAr, o.exclusionsAr ?? null, o.eligibleHolders)
            .lastInsertRowid
        );
        for (const bId of branchIds) {
          db.prepare('INSERT INTO offer_branches (offer_id, branch_id) VALUES (?, ?)').run(oId, bId);
        }
      }

      writeAuditLog(db, {
        actorUserId: req.user!.sub,
        actorRole: req.user!.role,
        action: 'VENDOR_APPLICATION_CREATED',
        entityType: 'VENDOR',
        entityId: vendorId,
        outcome: 'SUCCESS',
      });

      db.exec('COMMIT;');
      res.status(201).json({
        vendorId,
        contractId,
        vendorCode,
        contractNumber,
        lifecycleStatus: 'DATA_COMPLETION',
        isPublished: false,
      });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  // Vendor Step 3: Generate official PDF from frozen snapshot -> AWAITING_SIGNATURE
  router.post(
    '/vendor/applications/:vendorId/generate-contract',
    requireAuth,
    requireRole(db, 'VENDOR'),
    async (req: AuthenticatedRequest, res) => {
      const vendorId = Number(req.params.vendorId);
      const vendor = db.prepare('SELECT * FROM vendors WHERE id = ?').get(vendorId) as Record<string, unknown> | undefined;
      if (!vendor) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      if (vendor.owner_user_id !== req.user!.sub) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'لا يمكنك الوصول لعقد منشأة أخرى' });
        return;
      }

      const contract = db
        .prepare(
          `SELECT c.*, ct.version_code
           FROM contracts c JOIN contract_templates ct ON ct.id = c.template_id
           WHERE c.vendor_id = ? ORDER BY c.id DESC LIMIT 1`
        )
        .get(vendorId) as Record<string, unknown> | undefined;
      if (!contract) {
        res.status(404).json({ error: 'NO_CONTRACT' });
        return;
      }

      const currentStatus = contract.status as VendorLifecycleStatus;
      if (!canTransitionContract(currentStatus, 'AWAITING_SIGNATURE') && currentStatus !== 'AWAITING_SIGNATURE') {
        res.status(409).json({ error: 'INVALID_STATE_TRANSITION', from: currentStatus, to: 'AWAITING_SIGNATURE' });
        return;
      }

      const branches = db
        .prepare(
          `SELECT vb.branch_name, vb.address_text, vb.phone, g.name_ar as governorate_name, l.name_ar as locality_name
           FROM vendor_branches vb
           JOIN governorates g ON g.id = vb.governorate_id
           JOIN localities l ON l.id = vb.locality_id
           WHERE vb.vendor_id = ?`
        )
        .all(vendorId) as Array<Record<string, string>>;

      const offers = db
        .prepare('SELECT service_code, service_name, discount_percent, terms_ar, eligible_holders FROM offers WHERE vendor_id = ?')
        .all(vendorId) as Array<Record<string, unknown>>;

      const snapshot: ContractSnapshot = {
        contractNumber: String(contract.contract_number),
        templateVersion: String(contract.version_code),
        generatedAt: new Date().toISOString(),
        vendor: {
          vendorCode: String(vendor.vendor_code),
          legalName: String(vendor.legal_name),
          tradeName: String(vendor.trade_name),
          sector: String(vendor.sector),
          commercialRegisterNo: String(vendor.commercial_register_no),
          taxCardNo: String(vendor.tax_card_no),
          contactName: String(vendor.contact_name),
          contactPhone: String(vendor.contact_phone),
          contactEmail: String(vendor.contact_email),
        },
        branches: branches.map((b) => ({
          branchName: b.branch_name,
          governorateName: b.governorate_name,
          localityName: b.locality_name,
          addressText: b.address_text,
          phone: b.phone,
        })),
        offers: offers.map((o) => ({
          serviceCode: String(o.service_code),
          serviceName: String(o.service_name),
          discountPercent: Number(o.discount_percent),
          termsAr: String(o.terms_ar),
          eligibleHolders: String(o.eligible_holders),
        })),
      };

      const pdfInfo = await generateContractPdfFile(snapshot);
      const snapshotJson = JSON.stringify(snapshot);
      const snapshotHash = crypto.createHash('sha256').update(snapshotJson).digest('hex');

      const fileId = Number(
        db
          .prepare(
            `INSERT INTO file_assets (owner_user_id, visibility, category, original_name, mime_type, size_bytes, storage_path, scan_status)
             VALUES (?, 'PRIVATE', 'contracts', ?, 'application/pdf', ?, ?, 'CLEAN')`
          )
          .run(req.user!.sub, `${contract.contract_number}.pdf`, pdfInfo.sizeBytes, pdfInfo.relativePath).lastInsertRowid
      );

      db.prepare(
        "UPDATE contracts SET status = 'AWAITING_SIGNATURE', data_snapshot_json = ?, snapshot_hash = ?, generated_pdf_file_id = ? WHERE id = ?"
      ).run(snapshotJson, snapshotHash, fileId, contract.id as number);
      db.prepare("UPDATE vendors SET lifecycle_status = 'AWAITING_SIGNATURE', updated_at = datetime('now') WHERE id = ?").run(vendorId);

      writeAuditLog(db, {
        actorUserId: req.user!.sub,
        actorRole: req.user!.role,
        action: 'CONTRACT_PDF_GENERATED',
        entityType: 'CONTRACT',
        entityId: contract.id as number,
        outcome: 'SUCCESS',
      });

      res.json({
        contractId: contract.id,
        status: 'AWAITING_SIGNATURE',
        generatedPdfFileId: fileId,
        snapshotHash,
        isPublished: false,
      });
    }
  );

  // Vendor Step 4: Upload signed & stamped PDF -> UNDER_REVIEW (remains hidden from public)
  router.post(
    '/vendor/applications/:vendorId/submit',
    requireAuth,
    requireRole(db, 'VENDOR'),
    upload.single('signedContract'),
    (req: AuthenticatedRequest, res) => {
      const vendorId = Number(req.params.vendorId);
      const vendor = db.prepare('SELECT * FROM vendors WHERE id = ?').get(vendorId) as Record<string, unknown> | undefined;
      if (!vendor) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      if (vendor.owner_user_id !== req.user!.sub) {
        res.status(403).json({ error: 'FORBIDDEN' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'MISSING_SIGNED_CONTRACT', message: 'يجب رفع نسخة العقد الموقعة والمختومة' });
        return;
      }

      const contract = db
        .prepare('SELECT * FROM contracts WHERE vendor_id = ? ORDER BY id DESC LIMIT 1')
        .get(vendorId) as Record<string, unknown> | undefined;
      if (!contract) {
        res.status(404).json({ error: 'NO_CONTRACT' });
        return;
      }
      const fromStatus = contract.status as VendorLifecycleStatus;
      if (!canTransitionContract(fromStatus, 'UNDER_REVIEW')) {
        res.status(409).json({
          error: 'INVALID_STATE_TRANSITION',
          message: 'يجب توليد العقد أولاً قبل رفع النسخة الموقعة',
          from: fromStatus,
          to: 'UNDER_REVIEW',
        });
        return;
      }

      let fileInfo: { fileId: number; storagePath: string };
      try {
        fileInfo = savePrivateFile(db, {
          ownerUserId: req.user!.sub,
          category: 'contract_signed',
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          buffer: req.file.buffer,
        });
      } catch (err) {
        res.status(400).json({ error: 'INVALID_FILE', message: (err as Error).message });
        return;
      }

      db.exec('BEGIN TRANSACTION;');
      try {
        db.prepare(
          "UPDATE contracts SET status = 'UNDER_REVIEW', signed_pdf_file_id = ?, submitted_at = datetime('now') WHERE id = ?"
        ).run(fileInfo.fileId, contract.id as number);
        db.prepare(
          "UPDATE vendors SET lifecycle_status = 'UNDER_REVIEW', is_published = 0, updated_at = datetime('now') WHERE id = ?"
        ).run(vendorId);
        db.prepare("UPDATE offers SET status = 'UNDER_REVIEW' WHERE vendor_id = ?").run(vendorId);

        writeAuditLog(db, {
          actorUserId: req.user!.sub,
          actorRole: req.user!.role,
          action: 'CONTRACT_SUBMITTED_FOR_REVIEW',
          entityType: 'CONTRACT',
          entityId: contract.id as number,
          outcome: 'SUCCESS',
        });
        db.exec('COMMIT;');
        res.json({
          status: 'UNDER_REVIEW',
          signedPdfFileId: fileInfo.fileId,
          isPublished: false,
          message: 'تم رفع العقد وإرسال الطلب للمراجعة النقابية (محجوب عن الجمهور لحين الاعتماد)',
        });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  );

  // Vendor Offer Change Request (BR-06, BR-11, AC-14): does NOT alter live offer until reviewed
  router.post(
    '/vendor/offers/:offerId/change-request',
    requireAuth,
    requireRole(db, 'VENDOR'),
    (req: AuthenticatedRequest, res) => {
      const offerId = Number(req.params.offerId);
      const parsed = offerChangeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
        return;
      }
      const offer = db
        .prepare(
          'SELECT o.id, o.vendor_id, v.owner_user_id FROM offers o JOIN vendors v ON v.id = o.vendor_id WHERE o.id = ?'
        )
        .get(offerId) as { id: number; vendor_id: number; owner_user_id: number } | undefined;
      if (!offer) {
        res.status(404).json({ error: 'NOT_FOUND' });
        return;
      }
      if (offer.owner_user_id !== req.user!.sub) {
        res.status(403).json({ error: 'FORBIDDEN' });
        return;
      }
      const d = parsed.data;
      const result = db
        .prepare(
          `INSERT INTO offer_change_requests (offer_id, vendor_id, proposed_service_name, proposed_discount_percent, proposed_terms_ar, proposed_exclusions_ar, status)
           VALUES (?, ?, ?, ?, ?, ?, 'UNDER_REVIEW')`
        )
        .run(offer.id, offer.vendor_id, d.proposedServiceName, d.proposedDiscountPercent, d.proposedTermsAr, d.proposedExclusionsAr ?? null);

      writeAuditLog(db, {
        actorUserId: req.user!.sub,
        actorRole: req.user!.role,
        action: 'OFFER_CHANGE_REQUESTED',
        entityType: 'OFFER',
        entityId: offer.id,
        outcome: 'SUCCESS',
      });

      res.status(201).json({
        changeRequestId: Number(result.lastInsertRowid),
        status: 'UNDER_REVIEW',
        message: 'تم إرسال طلب تعديل العرض للمراجعة؛ العرض المنشور حالياً لم يتغير لحين الاعتماد',
      });
    }
  );

  // Authorized Vendor Branch QR Verification (Section 8, AC-04, AC-05)
  // Returns eligibility result + minimal visual verification info ONLY — never National ID or kinship docs!
  router.post('/vendor/verify-pass', requireAuth, requireRole(db, 'VENDOR'), (req: AuthenticatedRequest, res) => {
    const parsed = verifyPassSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.issues });
      return;
    }
    const { qrToken, branchId, offerId } = parsed.data;

    const branch = db
      .prepare(
        `SELECT vb.id, vb.vendor_id, vb.branch_name, v.owner_user_id, v.lifecycle_status, v.is_published, v.trade_name
         FROM vendor_branches vb
         JOIN vendors v ON v.id = vb.vendor_id
         WHERE vb.id = ? AND vb.is_active = 1`
      )
      .get(branchId) as
      | {
          id: number;
          vendor_id: number;
          branch_name: string;
          owner_user_id: number;
          lifecycle_status: string;
          is_published: number;
          trade_name: string;
        }
      | undefined;

    if (!branch || branch.owner_user_id !== req.user!.sub) {
      res.status(403).json({ error: 'BRANCH_FORBIDDEN', message: 'الفرع غير تابع لحساب المورد المصرح له' });
      return;
    }

    if (branch.lifecycle_status !== 'LIVE' || !branch.is_published) {
      res.status(403).json({ valid: false, result: 'INVALID', message: 'تعاقد المورد غير سارٍ أو غير منشور' });
      return;
    }

    const sigCheck = verifyQrTokenSignature(qrToken);
    if (!sigCheck.valid || !sigCheck.payload) {
      const result = sigCheck.expired ? 'EXPIRED' : 'INVALID';
      db.prepare(
        'INSERT INTO verification_events (vendor_id, branch_id, offer_id, verifier_user_id, result, failure_code) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(branch.vendor_id, branch.id, offerId ?? null, req.user!.sub, result, result);
      res.status(200).json({
        valid: false,
        result,
        message: sigCheck.expired ? 'انتهت صلاحية رمز التحقق (QR)' : 'رمز التحقق غير صالح أو تم التلاعب به',
      });
      return;
    }

    const tokenRow = db
      .prepare('SELECT jti, pass_id, offer_id, status FROM qr_tokens WHERE jti = ?')
      .get(sigCheck.payload.jti) as { jti: string; pass_id: number; offer_id: number | null; status: string } | undefined;

    if (!tokenRow || tokenRow.status !== 'ACTIVE') {
      db.prepare(
        'INSERT INTO verification_events (pass_id, jti, vendor_id, branch_id, offer_id, verifier_user_id, result, failure_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(sigCheck.payload.passId, sigCheck.payload.jti, branch.vendor_id, branch.id, offerId ?? null, req.user!.sub, 'REVOKED', 'TOKEN_NOT_ACTIVE');
      res.status(200).json({ valid: false, result: 'REVOKED', message: 'الرمز ملغى أو غير نشط' });
      return;
    }

    const passInfo = db
      .prepare(
        `SELECT dp.id, dp.pass_code, dp.holder_type, dp.status,
                m.membership_status, m.syndicate_number,
                COALESCE(u.full_name, fm.full_name) as holder_name,
                COALESCE(fm.relationship, 'ENGINEER') as relationship,
                fm.eligibility_status
         FROM digital_passes dp
         LEFT JOIN members m ON m.id = dp.member_id
         LEFT JOIN users u ON u.id = m.user_id
         LEFT JOIN family_members fm ON fm.id = dp.family_member_id
         LEFT JOIN members m2 ON m2.id = fm.member_id
         WHERE dp.id = ?`
      )
      .get(tokenRow.pass_id) as
      | {
          id: number;
          pass_code: string;
          holder_type: 'MEMBER' | 'FAMILY_MEMBER';
          status: string;
          membership_status: string | null;
          syndicate_number: string | null;
          holder_name: string;
          relationship: string;
          eligibility_status: string | null;
        }
      | undefined;

    if (!passInfo || passInfo.status !== 'ACTIVE') {
      res.status(200).json({ valid: false, result: 'REVOKED', message: 'البطاقة الرقمية موقوفة أو ملغاة' });
      return;
    }

    // Check parent member status for family passes too
    if (passInfo.holder_type === 'FAMILY_MEMBER') {
      const parentMember = db
        .prepare(
          `SELECT m.membership_status, m.syndicate_number FROM digital_passes dp
           JOIN family_members fm ON fm.id = dp.family_member_id
           JOIN members m ON m.id = fm.member_id WHERE dp.id = ?`
        )
        .get(passInfo.id) as { membership_status: string; syndicate_number: string } | undefined;
      if (!parentMember || parentMember.membership_status !== 'ACTIVE' || passInfo.eligibility_status !== 'APPROVED') {
        res.status(200).json({ valid: false, result: 'REVOKED', message: 'أهلية فرد الأسرة أو العضوية الأساسية غير سارية' });
        return;
      }
      passInfo.syndicate_number = parentMember.syndicate_number;
    } else if (passInfo.membership_status !== 'ACTIVE') {
      res.status(200).json({ valid: false, result: 'REVOKED', message: 'عضوية المهندس غير سارية' });
      return;
    }

    const effectiveOfferId = offerId ?? tokenRow.offer_id;
    let verifiedOffer: { id: number; service_name: string; discount_percent: number; terms_ar: string } | null = null;
    if (effectiveOfferId) {
      const offer = db
        .prepare(
          `SELECT o.id, o.vendor_id, o.service_name, o.discount_percent, o.terms_ar, o.eligible_holders, o.status
           FROM offers o
           JOIN offer_branches ob ON ob.offer_id = o.id
           WHERE o.id = ? AND ob.branch_id = ? AND o.vendor_id = ? AND o.status = 'LIVE'`
        )
        .get(effectiveOfferId, branch.id, branch.vendor_id) as
        | {
            id: number;
            vendor_id: number;
            service_name: string;
            discount_percent: number;
            terms_ar: string;
            eligible_holders: string;
            status: string;
          }
        | undefined;

      if (!offer || (offer.eligible_holders === 'MEMBER_ONLY' && passInfo.holder_type !== 'MEMBER')) {
        db.prepare(
          'INSERT INTO verification_events (pass_id, jti, vendor_id, branch_id, offer_id, verifier_user_id, result, failure_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(passInfo.id, tokenRow.jti, branch.vendor_id, branch.id, effectiveOfferId, req.user!.sub, 'SCOPE_MISMATCH', 'OFFER_OR_BRANCH_MISMATCH');
        res.status(200).json({
          valid: false,
          result: 'SCOPE_MISMATCH',
          message: 'العرض غير مشمول في هذا الفرع أو غير منطبق على فئة حامل البطاقة (AC-05)',
        });
        return;
      }
      verifiedOffer = {
        id: offer.id,
        service_name: offer.service_name,
        discount_percent: offer.discount_percent,
        terms_ar: offer.terms_ar,
      };
    }

    db.prepare(
      'INSERT INTO verification_events (pass_id, jti, vendor_id, branch_id, offer_id, verifier_user_id, result) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(passInfo.id, tokenRow.jti, branch.vendor_id, branch.id, effectiveOfferId ?? null, req.user!.sub, 'VALID');

    res.json({
      valid: true,
      result: 'VALID',
      message: 'بطاقة رقمية سارية ومستحقة للخصم',
      // Minimal visual verification info ONLY — NO National ID, NO kinship docs!
      holderVerification: {
        holderName: passInfo.holder_name,
        holderType: passInfo.holder_type,
        relationship: passInfo.relationship,
        passCode: passInfo.pass_code,
        syndicateNumber: passInfo.syndicate_number,
      },
      branchName: branch.branch_name,
      offer: verifiedOffer,
    });
  });

  return router;
}
