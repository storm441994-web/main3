import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { ENV } from '../config/env.js';
import { hashNationalId, hashPassword } from '../utils/crypto.js';

export const DEMO_ADMIN_MFA_SECRET = '0123456789abcdef0123456789abcdef';

export function seedDatabase(db: DatabaseSync): void {
  const existingGovs = db.prepare('SELECT COUNT(*) as c FROM governorates').get() as { c: number };
  if (existingGovs.c > 0) return;

  db.exec('BEGIN TRANSACTION;');
  try {
    // 1. All 27 Egyptian Governorates (BR-09: Beheira as default anchor)
    const govs: Array<[string, string, string, number, string]> = [
      ['BH', 'البحيرة', 'Beheira', 1, '01090001001'],
      ['CA', 'القاهرة', 'Cairo', 0, '01090001002'],
      ['AX', 'الإسكندرية', 'Alexandria', 0, '01090001003'],
      ['GZ', 'الجيزة', 'Giza', 0, '01090001004'],
      ['DK', 'الدقهلية', 'Dakahlia', 0, '01090001005'],
      ['GH', 'الغربية', 'Gharbia', 0, '01090001006'],
      ['SH', 'الشرقية', 'Sharqia', 0, '01090001007'],
      ['MN', 'المنوفية', 'Monufia', 0, '01090001008'],
      ['KS', 'كفر الشيخ', 'Kafr El-Sheikh', 0, '01090001009'],
      ['DM', 'دمياط', 'Damietta', 0, '01090001010'],
      ['PS', 'بورسعيد', 'Port Said', 0, '01090001011'],
      ['IS', 'الإسماعيلية', 'Ismailia', 0, '01090001012'],
      ['SZ', 'السويس', 'Suez', 0, '01090001013'],
      ['QL', 'القليوبية', 'Qalyubia', 0, '01090001014'],
      ['BS', 'بني سويف', 'Beni Suef', 0, '01090001015'],
      ['FY', 'الفيوم', 'Fayoum', 0, '01090001016'],
      ['MY', 'المنيا', 'Minya', 0, '01090001017'],
      ['AS', 'أسيوط', 'Asyut', 0, '01090001018'],
      ['SG', 'سوهاج', 'Sohag', 0, '01090001019'],
      ['QN', 'قنا', 'Qena', 0, '01090001020'],
      ['LX', 'الأقصر', 'Luxor', 0, '01090001021'],
      ['AN', 'أسوان', 'Aswan', 0, '01090001022'],
      ['RS', 'البحر الأحمر', 'Red Sea', 0, '01090001023'],
      ['NV', 'الوادي الجديد', 'New Valley', 0, '01090001024'],
      ['MT', 'مطروح', 'Matrouh', 0, '01090001025'],
      ['NS', 'شمال سيناء', 'North Sinai', 0, '01090001026'],
      ['SS', 'جنوب سيناء', 'South Sinai', 0, '01090001027'],
    ];

    const insertGov = db.prepare(
      'INSERT INTO governorates (code, name_ar, name_en, is_default_anchor, whatsapp_support_number) VALUES (?, ?, ?, ?, ?)'
    );
    for (const g of govs) insertGov.run(...g);

    const getGovId = (code: string) =>
      (db.prepare('SELECT id FROM governorates WHERE code = ?').get(code) as { id: number }).id;

    const bhId = getGovId('BH');
    const caId = getGovId('CA');
    const axId = getGovId('AX');
    const gzId = getGovId('GZ');

    // 2. All 16 Beheira Localities from Reference + key Cairo/Alex/Giza localities
    const insertLoc = db.prepare(
      'INSERT INTO localities (governorate_id, code, name_ar, name_en, locality_type) VALUES (?, ?, ?, ?, ?)'
    );
    const beheiraLocalities: Array<[string, string, string, string]> = [
      ['BH-DAMANHOUR', 'دمنهور', 'Damanhour', 'CENTER'],
      ['BH-KAFR_EL_DAWAR', 'كفر الدوار', 'Kafr El-Dawar', 'CENTER'],
      ['BH-RASHID', 'رشيد', 'Rashid', 'CENTER'],
      ['BH-EDKU', 'إدكو', 'Edku', 'CENTER'],
      ['BH-ABU_HUMMUS', 'أبو حمص', 'Abu Hummus', 'CENTER'],
      ['BH-MAHMOUDIA', 'المحمودية', 'El-Mahmoudia', 'CENTER'],
      ['BH-RAHMANIA', 'الرحمانية', 'El-Rahmaniya', 'CENTER'],
      ['BH-SHUBRAKHIT', 'شبراخيت', 'Shubrakhit', 'CENTER'],
      ['BH-ITAY_EL_BAROUD', 'إيتاي البارود', 'Itay El-Baroud', 'CENTER'],
      ['BH-DELENGAT', 'الدلنجات', 'El-Delengat', 'CENTER'],
      ['BH-KOM_HAMADA', 'كوم حمادة', 'Kom Hamada', 'CENTER'],
      ['BH-HOSH_ISSA', 'حوش عيسى', 'Hosh Issa', 'CENTER'],
      ['BH-ABU_EL_MATAMIR', 'أبو المطامير', 'Abu El-Matamir', 'CENTER'],
      ['BH-NUBARIA', 'النوبارية', 'El-Nubaria', 'CITY'],
      ['BH-WADI_EL_NATRUN', 'وادي النطرون', 'Wadi El-Natrun', 'CENTER'],
      ['BH-BADR', 'بدر', 'Badr', 'CENTER'],
    ];
    for (const [code, ar, en, t] of beheiraLocalities) insertLoc.run(bhId, code, ar, en, t);

    insertLoc.run(caId, 'CA-NASR_CITY', 'مدينة نصر', 'Nasr City', 'DISTRICT');
    insertLoc.run(caId, 'CA-MAADI', 'المعادي', 'Maadi', 'DISTRICT');
    insertLoc.run(axId, 'AX-SMOUHA', 'سموحة', 'Smouha', 'DISTRICT');
    insertLoc.run(gzId, 'GZ-DOKKI', 'الدقي', 'Dokki', 'DISTRICT');

    const getLocId = (code: string) =>
      (db.prepare('SELECT id FROM localities WHERE code = ?').get(code) as { id: number }).id;

    // 3. Engineering Divisions
    const divisions = [
      ['CIVIL', 'الهندسة المدنية', 'Civil Engineering'],
      ['ARCH', 'الهندسة المعمارية', 'Architectural Engineering'],
      ['ELEC', 'الهندسة الكهربائية', 'Electrical Engineering'],
      ['MECH', 'الهندسة الميكانيكية', 'Mechanical Engineering'],
      ['CHEM', 'الهندسة الكيميائية والنووية', 'Chemical & Nuclear Engineering'],
      ['TEXTILE', 'هندسة الغزل والنسيج', 'Textile Engineering'],
      ['MINING', 'هندسة التعدين والبترول', 'Mining & Petroleum Engineering'],
    ];
    const insertDiv = db.prepare('INSERT INTO engineering_divisions (code, name_ar, name_en) VALUES (?, ?, ?)');
    for (const d of divisions) insertDiv.run(...d);
    const civilId = (db.prepare("SELECT id FROM engineering_divisions WHERE code = 'CIVIL'").get() as { id: number }).id;
    const elecId = (db.prepare("SELECT id FROM engineering_divisions WHERE code = 'ELEC'").get() as { id: number }).id;
    const archId = (db.prepare("SELECT id FROM engineering_divisions WHERE code = 'ARCH'").get() as { id: number }).id;

    // 4. Roles
    const roles: Array<[string, string, string]> = [
      ['SUPER_ADMIN', 'مدير عام المنظومة', 'إدارة شاملة للمحافظات واللجان والصلاحيات'],
      ['GOVERNORATE_ADMIN', 'مدير النقابة الفرعية', 'إدارة المحتوى والموردين والأسرة في نطاق محافظته'],
      ['CONTRACT_REVIEWER', 'مسؤول التعاقدات', 'مراجعة العقود واعتماد أو رفض الموردين وتعديلات العروض'],
      ['COMMITTEE_EDITOR', 'مسؤول اللجنة', 'إدارة أخبار وفعاليات وتشكيل لجنته'],
      ['SUPPORT_AGENT', 'موظف خدمة الأعضاء', 'الاستعلام الفوري ونسخ ردود واتساب وتسجيل البلاغات'],
      ['VENDOR', 'مورد / جهة متعاقدة', 'إدارة الفروع والخصومات والعقود والتحقق من QR'],
      ['MEMBER', 'مهندس عضو', 'إدارة الهوية الرقمية والأسرة والبطاقات والخدمات'],
    ];
    const insertRole = db.prepare('INSERT INTO roles (code, name_ar, description_ar) VALUES (?, ?, ?)');
    for (const r of roles) insertRole.run(...r);
    const getRoleId = (code: string) =>
      (db.prepare('SELECT id FROM roles WHERE code = ?').get(code) as { id: number }).id;

    // 5. 8 Committees with custom vector logos
    const committees: Array<[string, string, string, string, number | null, string, string]> = [
      ['SCIENTIFIC', 'اللجنة العلمية والتدريب', 'Scientific & Training Committee', 'تنظيم الندوات الفنية والدورات التخصصية وإتاحة الكودات والأدلة الاسترشادية.', bhId, 'SCIENTIFIC', '#1E3A5F'],
      ['YOUTH', 'لجنة الشباب والتدريب المهني', 'Youth Committee', 'دعم شباب المهندسين، التدريب الصيفي، التوظيف، ومسابقات التحول الرقمي.', bhId, 'YOUTH', '#0E7490'],
      ['WOMEN', 'لجنة المرأة والمهندسات', 'Women Engineers Committee', 'تمكين المهندسات مهنياً واجتماعياً وتنظيم الملتقيات الأسرية المتخصصة.', bhId, 'WOMEN', '#7C2D5B'],
      ['SOCIAL', 'اللجنة الاجتماعية والرحلات', 'Social & Trips Committee', 'إدارة الرحلات العائلية والمصايف والأنشطة الرياضية وخصومات الأندية.', bhId, 'SOCIAL', '#0F766E'],
      ['CULTURAL', 'اللجنة الثقافية والإعلامية', 'Cultural & Media Committee', 'المركز الإعلامي، نشر قرارات المجلس، الندوات الثقافية ولوحة الشرف.', bhId, 'CULTURAL', '#9A6B16'],
      ['HEALTHCARE', 'لجنة الرعاية الصحية', 'Healthcare Committee', 'متابعة شبكة المستشفيات ومعامل التحاليل والأشعة والصيدليات بالمحافظة.', bhId, 'HEALTHCARE', '#047857'],
      ['CONTRACTS', 'لجنة التعاقدات والمزايا', 'Contracts & Benefits Committee', 'التفاوض مع الموردين التجاريين والطبيين ومراجعة مصفوفات الخصومات.', bhId, 'CONTRACTS', '#B45309'],
      ['DIGITAL_INNOVATION', 'لجنة التحول الرقمي والابتكار', 'Digital Innovation Committee', 'رعاية المشروعات الناشئة والمنصة التعليمية للبرمجة والذكاء الاصطناعي والروبوتات.', bhId, 'DIGITAL_INNOVATION', '#1D4ED8'],
    ];
    const insertCommittee = db.prepare(
      'INSERT INTO committees (code, name_ar, name_en, description_ar, governorate_id, logo_key, accent_color) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const c of committees) insertCommittee.run(...c);
    const getCommId = (code: string) =>
      (db.prepare('SELECT id FROM committees WHERE code = ?').get(code) as { id: number }).id;

    const sciCommId = getCommId('SCIENTIFIC');
    const healthCommId = getCommId('HEALTHCARE');
    const socialCommId = getCommId('SOCIAL');

    const insertCommMember = db.prepare(
      'INSERT INTO committee_members (committee_id, full_name, position_ar, division_name, display_order) VALUES (?, ?, ?, ?, ?)'
    );
    insertCommMember.run(sciCommId, 'م. طارق المنشاوي (تجريبي)', 'مقرر اللجنة العلمية', 'الهندسة المدنية', 1);
    insertCommMember.run(sciCommId, 'م. ندى السعيد (تجريبي)', 'أمين سر اللجنة', 'الهندسة الكهربائية', 2);
    insertCommMember.run(healthCommId, 'م. حسام البحيري (تجريبي)', 'مقرر لجنة الرعاية الصحية', 'الهندسة الميكانيكية', 1);
    insertCommMember.run(socialCommId, 'م. سمر عبد الله (تجريبي)', 'مقرر اللجنة الاجتماعية', 'الهندسة المعمارية', 1);

    // 6. 15 Service Categories (9 Medical + 6 Commercial)
    const categories: Array<[string, string, string, string, string]> = [
      ['MEDICAL', 'HOSPITALS', 'المستشفيات', 'Hospitals', 'Hospital'],
      ['MEDICAL', 'SPECIALIZED_CENTERS', 'المراكز الطبية المتخصصة', 'Specialized Medical Centers', 'Stethoscope'],
      ['MEDICAL', 'CLINICS', 'العيادات', 'Clinics', 'HeartPulse'],
      ['MEDICAL', 'LABS', 'معامل التحاليل', 'Medical Laboratories', 'FlaskConical'],
      ['MEDICAL', 'RADIOLOGY', 'مراكز الأشعة', 'Radiology Centers', 'Scan'],
      ['MEDICAL', 'DENTAL', 'عيادات الأسنان', 'Dental Clinics', 'Smile'],
      ['MEDICAL', 'OPTICS_HEARING', 'البصريات والسمعيات', 'Optics & Hearing', 'Eye'],
      ['MEDICAL', 'PHYSIO_SPEECH', 'العلاج الطبيعي والتخاطب', 'Physiotherapy & Speech', 'Activity'],
      ['MEDICAL', 'PHARMACIES', 'الصيدليات المتعاقدة', 'Contracted Pharmacies', 'Pill'],
      ['COMMERCIAL', 'ELECTRONICS', 'الأجهزة الكهربائية والإلكترونيات', 'Electronics & Appliances', 'Tv'],
      ['COMMERCIAL', 'FURNITURE', 'الأثاث والمفروشات', 'Furniture & Furnishings', 'Sofa'],
      ['COMMERCIAL', 'CLOTHING', 'الملابس', 'Clothing & Apparel', 'Shirt'],
      ['COMMERCIAL', 'AUTO_SERVICE', 'صيانة وخدمات السيارات', 'Auto Services', 'Car'],
      ['COMMERCIAL', 'RESTAURANTS', 'المطاعم والكافيهات', 'Restaurants & Cafes', 'Utensils'],
      ['COMMERCIAL', 'BUILDING_MATERIALS', 'مواد البناء والتشطيبات', 'Building Materials & Finishing', 'Hammer'],
    ];
    const insertCat = db.prepare(
      'INSERT INTO service_categories (sector, code, name_ar, name_en, icon_name) VALUES (?, ?, ?, ?, ?)'
    );
    for (const c of categories) insertCat.run(...c);
    const getCatId = (code: string) =>
      (db.prepare('SELECT id FROM service_categories WHERE code = ?').get(code) as { id: number }).id;

    // 7. Users (Safe Demo Credentials)
    const demoPassHash = hashPassword('Demo@2026!');
    const insertUser = db.prepare(
      'INSERT INTO users (email, phone, full_name, password_hash, role_code, mfa_enabled, mfa_secret) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const insertRoleAssign = db.prepare(
      'INSERT INTO role_assignments (user_id, role_id, governorate_id, committee_id, vendor_id) VALUES (?, ?, ?, ?, ?)'
    );

    const superId = Number(insertUser.run('superadmin@demo.syndicate.eg', '01000000001', 'أدمن عام المنظومة (تجريبي)', demoPassHash, 'SUPER_ADMIN', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(superId, getRoleId('SUPER_ADMIN'), null, null, null);

    const bhAdminId = Number(insertUser.run('beheira.admin@demo.syndicate.eg', '01000000002', 'مدير نقابة البحيرة (تجريبي)', demoPassHash, 'GOVERNORATE_ADMIN', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(bhAdminId, getRoleId('GOVERNORATE_ADMIN'), bhId, null, null);

    const caAdminId = Number(insertUser.run('cairo.admin@demo.syndicate.eg', '01000000003', 'مدير نقابة القاهرة (تجريبي)', demoPassHash, 'GOVERNORATE_ADMIN', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(caAdminId, getRoleId('GOVERNORATE_ADMIN'), caId, null, null);

    const reviewerId = Number(insertUser.run('reviewer@demo.syndicate.eg', '01000000004', 'مسؤول التعاقدات (تجريبي)', demoPassHash, 'CONTRACT_REVIEWER', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(reviewerId, getRoleId('CONTRACT_REVIEWER'), bhId, null, null);

    const commEditorId = Number(insertUser.run('committee@demo.syndicate.eg', '01000000005', 'محرر اللجنة العلمية (تجريبي)', demoPassHash, 'COMMITTEE_EDITOR', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(commEditorId, getRoleId('COMMITTEE_EDITOR'), bhId, sciCommId, null);

    const supportId = Number(insertUser.run('support@demo.syndicate.eg', '01000000006', 'موظف خدمة الأعضاء (تجريبي)', demoPassHash, 'SUPPORT_AGENT', 1, DEMO_ADMIN_MFA_SECRET).lastInsertRowid);
    insertRoleAssign.run(supportId, getRoleId('SUPPORT_AGENT'), bhId, null, null);

    const vendorLiveUserId = Number(insertUser.run('vendor.damanhour@demo.syndicate.eg', '01000000007', 'مورد: مركز النخبة للأشعة (تجريبي)', demoPassHash, 'VENDOR', 0, null).lastInsertRowid);
    const vendorPendingUserId = Number(insertUser.run('vendor.pending@demo.syndicate.eg', '01000000008', 'مورد قيد المراجعة (تجريبي)', demoPassHash, 'VENDOR', 0, null).lastInsertRowid);
    const memberUserId = Number(insertUser.run('engineer@demo.syndicate.eg', '01012345678', 'م. كريم عبد الرحمن (حساب تجريبي)', demoPassHash, 'MEMBER', 0, null).lastInsertRowid);

    // 8. Safe Demo Syndicate Registry (for registration verification tests)
    const insertReg = db.prepare(
      'INSERT INTO syndicate_registry_demo (syndicate_number, national_id_hash, full_name, division_id, governorate_id, membership_status) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertReg.run('DEMO-BH-10452', hashNationalId('29501011800123'), 'م. كريم عبد الرحمن (حساب تجريبي)', civilId, bhId, 'ACTIVE');
    insertReg.run('DEMO-BH-20901', hashNationalId('29605051800456'), 'م. نهى إبراهيم المنسي (تجريبي)', elecId, bhId, 'ACTIVE');
    insertReg.run('DEMO-CA-30011', hashNationalId('29002020100789'), 'م. عمر شريف (تجريبي)', archId, caId, 'ACTIVE');

    // 9. Demo Member + Family + Passes
    const damanhourId = getLocId('BH-DAMANHOUR');
    const kafrId = getLocId('BH-KAFR_EL_DAWAR');
    const rashidId = getLocId('BH-RASHID');
    const itayId = getLocId('BH-ITAY_EL_BAROUD');
    const komHamadaId = getLocId('BH-KOM_HAMADA');
    const nasrCityId = getLocId('CA-NASR_CITY');

    const memberId = Number(
      db
        .prepare(
          `INSERT INTO members (user_id, syndicate_number, national_id_hash, national_id_masked, division_id, governorate_id, locality_id, address_text, membership_status, verified_against_registry)
           VALUES (?, 'DEMO-BH-10452', ?, '**********0123', ?, ?, ?, 'شارع الجمهورية، دمنهور، البحيرة', 'ACTIVE', 1)`
        )
        .run(memberUserId, hashNationalId('29501011800123'), civilId, bhId, damanhourId)
        .lastInsertRowid
    );
    insertRoleAssign.run(memberUserId, getRoleId('MEMBER'), bhId, null, null);

    // Member Digital Pass
    db.prepare(
      "INSERT INTO digital_passes (pass_code, holder_type, member_id, status) VALUES ('PASS-DEMO-M-10452', 'MEMBER', ?, 'ACTIVE')"
    ).run(memberId);

    // Create dummy clean file for demo family proof
    const kinshipDir = path.join(ENV.STORAGE_ROOT, 'private', 'kinship');
    fs.mkdirSync(kinshipDir, { recursive: true });
    const demoProofPath = path.join(kinshipDir, 'demo_kinship_proof.pdf');
    fs.writeFileSync(demoProofPath, '%PDF-1.4\n% DEMO KINSHIP PROOF PLACEHOLDER\n%%EOF');
    const proofFileId = Number(
      db
        .prepare(
          `INSERT INTO file_assets (owner_user_id, visibility, category, original_name, mime_type, size_bytes, storage_path, scan_status)
           VALUES (?, 'PRIVATE', 'kinship', 'demo_marriage_cert.pdf', 'application/pdf', 64, 'private/kinship/demo_kinship_proof.pdf', 'CLEAN')`
        )
        .run(memberUserId).lastInsertRowid
    );

    const spouseId = Number(
      db
        .prepare(
          "INSERT INTO family_members (member_id, full_name, relationship, birth_date, national_id_masked, eligibility_status) VALUES (?, 'د. سارة محمد علي (تجريبي)', 'SPOUSE', '1997-04-12', '**********8812', 'APPROVED')"
        )
        .run(memberId).lastInsertRowid
    );
    db.prepare(
      "INSERT INTO family_verifications (family_member_id, document_file_id, status, reviewer_user_id, decision_reason, reviewed_at) VALUES (?, ?, 'APPROVED', ?, 'تم التحقق من وثيقة الزواج التجريبية', datetime('now'))"
    ).run(spouseId, proofFileId, bhAdminId);
    db.prepare(
      "INSERT INTO digital_passes (pass_code, holder_type, family_member_id, status) VALUES ('PASS-DEMO-F-201', 'FAMILY_MEMBER', ?, 'ACTIVE')"
    ).run(spouseId);

    const childId = Number(
      db
        .prepare(
          "INSERT INTO family_members (member_id, full_name, relationship, birth_date, national_id_masked, eligibility_status) VALUES (?, 'يوسف كريم عبد الرحمن (تجريبي)', 'CHILD', '2018-09-01', '**********3301', 'PENDING')"
        )
        .run(memberId).lastInsertRowid
    );
    db.prepare(
      "INSERT INTO family_verifications (family_member_id, document_file_id, status) VALUES (?, ?, 'PENDING')"
    ).run(childId, proofFileId);

    // 10. Official Contract Template (Demo)
    const templateId = Number(
      db
        .prepare(
          "INSERT INTO contract_templates (version_code, title_ar, body_template_ar, is_active, is_demo_template) VALUES ('TPL-2026-V1-DEMO', 'نموذج عقد تعاون وخصومات نقابة المهندسين بالبحيرة (قالب تجريبي)', 'يلتزم الطرف الثاني بتقديم نسب الخصم المعتمدة للمهندسين وأسرهم حاملي البطاقة الرقمية السارية.', 1, 1)"
        )
        .run().lastInsertRowid
    );

    // 11. Live Vendors + Branches + Offers across Beheira & Cairo
    const createLiveVendor = (opts: {
      ownerId: number;
      vendorCode: string;
      legalName: string;
      tradeName: string;
      sector: 'MEDICAL' | 'COMMERCIAL';
      catCode: string;
      phone: string;
      branches: Array<{ govId: number; locId: number; name: string; addr: string; lat: number; lng: number }>;
      offers: Array<{ code: string; name: string; pct: number; terms: string }>;
    }) => {
      const vId = Number(
        db
          .prepare(
            `INSERT INTO vendors (owner_user_id, vendor_code, legal_name, trade_name, sector, category_id, commercial_register_no, tax_card_no, contact_name, contact_phone, contact_email, whatsapp_number, lifecycle_status, is_published)
             VALUES (?, ?, ?, ?, ?, ?, 'CR-DEMO-9912', 'TC-DEMO-8841', 'مدير التعاقدات بالمنشأة', ?, 'vendor@demo.eg', ?, 'LIVE', 1)`
          )
          .run(opts.ownerId, opts.vendorCode, opts.legalName, opts.tradeName, opts.sector, getCatId(opts.catCode), opts.phone, opts.phone).lastInsertRowid
      );

      const branchIds: number[] = [];
      for (const b of opts.branches) {
        const bId = Number(
          db
            .prepare(
              `INSERT INTO vendor_branches (vendor_id, governorate_id, locality_id, branch_name, address_text, phone, latitude, longitude, working_hours)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, '9 ص - 10 م يومياً')`
            )
            .run(vId, b.govId, b.locId, b.name, b.addr, opts.phone, b.lat, b.lng).lastInsertRowid
        );
        branchIds.push(bId);
      }

      const cId = Number(
        db
          .prepare(
            `INSERT INTO contracts (vendor_id, template_id, contract_number, version_no, status, data_snapshot_json, snapshot_hash, start_date, end_date, submitted_at, approved_at)
             VALUES (?, ?, ?, 1, 'LIVE', '{}', 'demo-snapshot-hash', '2026-01-01', '2027-12-31', datetime('now'), datetime('now'))`
          )
          .run(vId, templateId, `CNT-${opts.vendorCode}`).lastInsertRowid
      );

      for (const o of opts.offers) {
        const oId = Number(
          db
            .prepare(
              `INSERT INTO offers (vendor_id, contract_id, service_code, service_name, discount_percent, terms_ar, eligible_holders, status, valid_from, valid_until)
               VALUES (?, ?, ?, ?, ?, ?, 'ALL', 'LIVE', '2026-01-01', '2027-12-31')`
            )
            .run(vId, cId, o.code, o.name, o.pct, o.terms).lastInsertRowid
        );
        for (const bId of branchIds) {
          db.prepare('INSERT INTO offer_branches (offer_id, branch_id) VALUES (?, ?)').run(oId, bId);
        }
      }
      return vId;
    };

    const eliteVendorId = createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-001',
      legalName: 'شركة النخبة للتشخيص الطبي والأشعة (تجريبي)',
      tradeName: 'مركز النخبة للأشعة والتحاليل',
      sector: 'MEDICAL',
      catCode: 'RADIOLOGY',
      phone: '01091112201',
      branches: [
        { govId: bhId, locId: damanhourId, name: 'فرع دمنهور الرئيسي', addr: 'شارع عبد السلام الشاذلي، برج المهندسين، دمنهور', lat: 31.0409, lng: 30.4699 },
        { govId: bhId, locId: kafrId, name: 'فرع كفر الدوار', addr: 'شارع بورسعيد، كفر الدوار', lat: 31.1339, lng: 30.1297 },
      ],
      offers: [
        { code: 'MED-BH-RAD-01', name: 'أشعة الرنين المغناطيسي والأشعة المقطعية', pct: 30, terms: 'يسري الخصم للمهندس والزوجة والأبناء والوالدين عند تفعيل البطاقة الرقمية.' },
        { code: 'MED-BH-RAD-02', name: 'باقة الفحص الشامل والأشعة التلفزيونية', pct: 25, terms: 'يشترط الحجز المسبق وإبراز رمز QR الساري.' },
      ],
    });
    insertRoleAssign.run(vendorLiveUserId, getRoleId('VENDOR'), bhId, null, eliteVendorId);

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-002',
      legalName: 'مستشفى البحيرة التخصصي الحديث (تجريبي)',
      tradeName: 'مستشفى البحيرة التخصصي',
      sector: 'MEDICAL',
      catCode: 'HOSPITALS',
      phone: '01091112202',
      branches: [{ govId: bhId, locId: damanhourId, name: 'المقر الرئيسي - دمنهور', addr: 'طريق القاهرة الإسكندرية الزراعي، دمنهور', lat: 31.0345, lng: 30.4612 }],
      offers: [{ code: 'MED-BH-HOS-01', name: 'الكشف بالعيادات الخارجية والعمليات الجراحية', pct: 20, terms: 'خصم 20% على الكشوفات و15% على الإقامة الداخلية.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-003',
      legalName: 'معامل الشفاء للتحاليل الطبية (تجريبي)',
      tradeName: 'معامل الشفاء',
      sector: 'MEDICAL',
      catCode: 'LABS',
      phone: '01091112203',
      branches: [
        { govId: bhId, locId: damanhourId, name: 'فرع دمنهور - الساعة', addr: 'ميدان الساعة، دمنهور', lat: 31.0365, lng: 30.4682 },
        { govId: bhId, locId: itayId, name: 'فرع إيتاي البارود', addr: 'شارع المحطة، إيتاي البارود', lat: 30.8861, lng: 30.6634 },
      ],
      offers: [{ code: 'MED-BH-LAB-01', name: 'تحاليل الدم والوظائف الحيوية والهرمونات', pct: 35, terms: 'يسري الخصم في جميع الفروع بدون حد أقصى.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-004',
      legalName: 'عيادات الابتسامة للأسنان (تجريبي)',
      tradeName: 'عيادات الابتسامة للأسنان',
      sector: 'MEDICAL',
      catCode: 'DENTAL',
      phone: '01091112204',
      branches: [{ govId: bhId, locId: rashidId, name: 'فرع رشيد', addr: 'كورنيش النيل، رشيد', lat: 31.4043, lng: 30.4163 }],
      offers: [{ code: 'MED-BH-DEN-01', name: 'الحشو والتنظيف وتقويم الأسنان', pct: 25, terms: 'تطبق الشروط على التركيبات بنسبة 15%.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-005',
      legalName: 'صيدليات الأمل المتحدة (تجريبي)',
      tradeName: 'صيدليات الأمل',
      sector: 'MEDICAL',
      catCode: 'PHARMACIES',
      phone: '01091112205',
      branches: [{ govId: bhId, locId: itayId, name: 'فرع إيتاي البارود', addr: 'شارع الجمهورية، إيتاي البارود', lat: 30.8872, lng: 30.6641 }],
      offers: [{ code: 'MED-BH-PHM-01', name: 'الأدوية المحلية والمستوردة ومستلزمات الرعاية', pct: 10, terms: 'خصم 10% على الأدوية المحلية و5% على المستوردة.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-006',
      legalName: 'الدلتا للأجهزة الكهربائية والإلكترونيات (تجريبي)',
      tradeName: 'الدلتا للإلكترونيات',
      sector: 'COMMERCIAL',
      catCode: 'ELECTRONICS',
      phone: '01091112206',
      branches: [{ govId: bhId, locId: damanhourId, name: 'معرض دمنهور', addr: 'شارع صلاح الدين، دمنهور', lat: 31.0422, lng: 30.4725 }],
      offers: [{ code: 'COM-BH-ELC-01', name: 'الأجهزة المنزلية والشاشات والتكييفات', pct: 12, terms: 'يسري الخصم على المبيعات النقدية داخل المعرض.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-007',
      legalName: 'مركز النيل لخدمة وصيانة السيارات (تجريبي)',
      tradeName: 'مركز النيل للسيارات',
      sector: 'COMMERCIAL',
      catCode: 'AUTO_SERVICE',
      phone: '01091112207',
      branches: [{ govId: bhId, locId: kafrId, name: 'مركز كفر الدوار', addr: 'الطريق الدولي، كفر الدوار', lat: 31.141, lng: 30.138 }],
      offers: [{ code: 'COM-BH-CAR-01', name: 'الصيانة الدورية وكشف الأعطال بالكمبيوتر', pct: 20, terms: 'خصم 20% على المصنعية و10% على قطع الغيار.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-BH-008',
      legalName: 'الوطنية لمواد البناء والتشطيبات (تجريبي)',
      tradeName: 'الوطنية للتشطيبات',
      sector: 'COMMERCIAL',
      catCode: 'BUILDING_MATERIALS',
      phone: '01091112208',
      branches: [{ govId: bhId, locId: komHamadaId, name: 'فرع كوم حمادة', addr: 'شارع التحرير، كوم حمادة', lat: 30.7615, lng: 30.7001 }],
      offers: [{ code: 'COM-BH-BLD-01', name: 'السيراميك والدهانات والأدوات الصحية', pct: 14, terms: 'للمشروعات السكنية والمهندسين بموجب البطاقة الرقمية.' }],
    });

    createLiveVendor({
      ownerId: vendorLiveUserId,
      vendorCode: 'VND-CA-001',
      legalName: 'مركز العاصمة التخصصي للبصريات (تجريبي)',
      tradeName: 'العاصمة للبصريات',
      sector: 'MEDICAL',
      catCode: 'OPTICS_HEARING',
      phone: '01091112299',
      branches: [{ govId: caId, locId: nasrCityId, name: 'فرع مدينة نصر', addr: 'شارع عباس العقاد، مدينة نصر، القاهرة', lat: 30.0561, lng: 31.3396 }],
      offers: [{ code: 'MED-CA-OPT-01', name: 'النظارات الطبية والعدسات', pct: 25, terms: 'متاح لأعضاء النقابة من جميع المحافظات.' }],
    });

    // Pending (Unpublished) Vendor — MUST NOT appear to public!
    const pendingVId = Number(
      db
        .prepare(
          `INSERT INTO vendors (owner_user_id, vendor_code, legal_name, trade_name, sector, category_id, commercial_register_no, tax_card_no, contact_name, contact_phone, contact_email, whatsapp_number, lifecycle_status, is_published)
           VALUES (?, 'VND-BH-PEND', 'شركة البناء الحديث للتجارة (قيد المراجعة)', 'البناء الحديث', 'COMMERCIAL', ?, 'CR-PEND-001', 'TC-PEND-001', 'أحمد المورد', '01091119999', 'pending@demo.eg', '01091119999', 'UNDER_REVIEW', 0)`
        )
        .run(vendorPendingUserId, getCatId('BUILDING_MATERIALS')).lastInsertRowid
    );
    insertRoleAssign.run(vendorPendingUserId, getRoleId('VENDOR'), bhId, null, pendingVId);
    const pendingBrId = Number(
      db
        .prepare(
          "INSERT INTO vendor_branches (vendor_id, governorate_id, locality_id, branch_name, address_text, phone) VALUES (?, ?, ?, 'فرع دمنهور - قيد المراجعة', 'شارع الجمهورية', '01091119999')"
        )
        .run(pendingVId, bhId, damanhourId).lastInsertRowid
    );
    const pendingContractId = Number(
      db
        .prepare(
          `INSERT INTO contracts (vendor_id, template_id, contract_number, version_no, status, data_snapshot_json, snapshot_hash, submitted_at)
           VALUES (?, ?, 'CNT-VND-BH-PEND', 1, 'UNDER_REVIEW', '{}', 'pending-hash', datetime('now'))`
        )
        .run(pendingVId, templateId).lastInsertRowid
    );
    const pendingOfferId = Number(
      db
        .prepare(
          "INSERT INTO offers (vendor_id, contract_id, service_code, service_name, discount_percent, terms_ar, status) VALUES (?, ?, 'COM-BH-PEND-01', 'خصم تجريبي غير منشور', 18, 'تحت المراجعة', 'UNDER_REVIEW')"
        )
        .run(pendingVId, pendingContractId).lastInsertRowid
    );
    db.prepare('INSERT INTO offer_branches (offer_id, branch_id) VALUES (?, ?)').run(pendingOfferId, pendingBrId);

    // 12. News, Board Decisions & Events
    const insertNews = db.prepare(
      'INSERT INTO news_items (committee_id, governorate_id, item_type, title_ar, summary_ar, body_ar, status, author_user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertNews.run(sciCommId, bhId, 'BOARD_DECISION', 'اعتماد خطة التدريب الهندسي للربع الأول بمحافظة البحيرة', 'وافق مجلس النقابة الفرعية بالبحيرة على حزمة ورش عمل تطبيقية في التصميم الإنشائي والطاقة المتجددة.', 'تفاصيل القرار: إطلاق 12 دورة متخصصة بمقر النقابة بدمنهور وكفر الدوار مع أولوية لشباب المهندسين.', 'PUBLISHED', bhAdminId);
    insertNews.run(healthCommId, bhId, 'NEWS', 'توسيع شبكة الرعاية الصحية بضم مراكز أشعة ومعامل جديدة في دمنهور ورشيد', 'انضمام 5 جهات طبية جديدة بنسبة خصم تصل إلى 35% لأعضاء النقابة وأسرهم.', 'تواصل لجنة الرعاية الصحية تعاقداتها الميدانية لتغطية كافة مراكز محافظة البحيرة الـ16.', 'PUBLISHED', bhAdminId);
    insertNews.run(sciCommId, bhId, 'ACHIEVEMENT_REPORT', 'تقرير إنجازات اللجنة العلمية: تدريب 420 مهندساً خلال النصف الأول', 'استعراض مؤشرات الأداء ونتائج ورش العمل الميدانية في مواقع المشروعات القومية بالبحيرة.', 'شملت الأنشطة زيارات ميدانية لمشروعات تطوير ميناء رشيد ومحطات المعالجة.', 'PUBLISHED', commEditorId);

    const insertEvent = db.prepare(
      'INSERT INTO events (committee_id, governorate_id, locality_id, event_type, title_ar, description_ar, location_text, starts_at, booking_mode, external_booking_url, capacity, booked_count, status, service_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertEvent.run(sciCommId, bhId, damanhourId, 'SEMINAR', 'ندوة الكود المصري للخرسانة والتحديثات الإنشائية 2026', 'ندوة علمية متخصصة يقدمها نخبة من أساتذة الهندسة الإنشائية بمقر نقابة البحيرة.', 'قاعة المؤتمرات الكبرى — مقر النقابة بدمنهور', '2026-12-15T17:00:00', 'INTERNAL', null, 80, 1, 'PUBLISHED', 'EVT-BH-SCI-01');
    insertEvent.run(getCommId('YOUTH'), bhId, rashidId, 'FIELD_VISIT', 'زيارة ميدانية لمشروعات تطوير مدينة رشيد الجديدة', 'جولة هندسية تطبيقية لشباب المهندسين للتعرف على أعمال البنية التحتية والطرق.', 'التجمع أمام مقر النقابة بدمنهور', '2026-12-22T09:00:00', 'INTERNAL', null, 40, 0, 'PUBLISHED', 'EVT-BH-YTH-02');

    // 13. Educational Resources & Honor Roll
    const insertEdu = db.prepare(
      'INSERT INTO educational_resources (track, grade_level, subject_ar, title_ar, summary_ar, resource_url, license_status, governorate_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertEdu.run('BASIC_SECONDARY', 'الثالث الثانوي', 'الفيزياء والرياضيات', 'مذكرة المراجعة النهائية في الديناميكا والكهربية', 'ملخصات مركزة وأسئلة تطبيقية من إعداد نخبة من المعلمين والمهندسين المتطوعين.', '#edu-demo-physics', 'OPEN_LICENSE', bhId);
    insertEdu.run('FUTURE_SKILLS', 'المرحلة الإعدادية والثانوية', 'البرمجة والذكاء الاصطناعي', 'أساسيات بايثون وبناء النماذج الذكية للناشئين', 'برنامج تدريبي تفاعلي لأبناء المهندسين لتنمية التفكير الخوارزمي.', '#edu-demo-ai', 'SYNDICATE_OWNED', bhId);
    insertEdu.run('ACADEMIC_GUIDANCE', 'الثانوية العامة', 'الإرشاد الأكاديمي', 'دليل اختيار التخصصات الهندسية ومستقبل سوق العمل', 'لقاءات إرشادية لاختيار الكليات والأقسام الهندسية المناسبة.', '#edu-demo-guide', 'OPEN_LICENSE', bhId);

    const insertHonor = db.prepare(
      'INSERT INTO honor_entries (student_name, parent_engineer_name, governorate_id, category, achievement_ar, year, is_minor, guardian_consent_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertHonor.run('مريم طارق عبد الفتاح (تجريبي)', 'م. طارق عبد الفتاح', bhId, 'ACADEMIC_EXCELLENCE', 'المركز الأول على مستوى إدارة دمنهور التعليمية - الشهادة الإعدادية', 2026, 1, 1);
    insertHonor.run('م. داليا محمود (تجريبي)', '—', bhId, 'DISTINGUISHED_ENGINEER', 'جائزة التميز في مشروعات ترشيد المياه بالبحيرة', 2026, 0, 1);

    // 14. Engineering Library & Experts
    const insertLib = db.prepare(
      'INSERT INTO library_resources (category, division_id, governorate_id, title_ar, author_or_source, edition_version, summary_ar, license_status, download_allowed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertLib.run('ENGINEERING_CODE', civilId, bhId, 'الدليل الاسترشادي لأعمال الأساسات والتربة الدلتوية', 'اللجنة العلمية - فرع البحيرة (نموذج تجريبي)', 'الإصدار الثاني 2026', 'إرشادات فنية مخصصة لطبيعة التربة الطينية والمياه الجوفية بمحافظة البحيرة.', 'SYNDICATE_APPROVED', 1);
    insertLib.run('PROJECT_ARCHIVE', archId, bhId, 'أرشيف مشروعات تطوير كورنيش دمنهور ورشيد التنموية', 'أرشيف النقابة الفرعية بالبحيرة', '2025-2026', 'توثيق هندسي ومخططات عامة للمشروعات التنموية بالمحافظة.', 'OPEN_LICENSE', 1);
    insertLib.run('FAMILY_CULTURE', null, bhId, 'دليل الإدارة الأسرية والتربية الرقمية الآمنة', 'اللجنة الثقافية والاجتماعية', '2026', 'مرجع تثقيفي للأسر المهندسة حول التوازن الأسري وحماية الأبناء رقمياً.', 'OPEN_LICENSE', 1);

    const insertExpert = db.prepare(
      'INSERT INTO experts (full_name, division_id, specialty_ar, years_experience, governorate_id) VALUES (?, ?, ?, ?, ?)'
    );
    insertExpert.run('د. م. هشام الشافعي (استشاري تجريبي)', civilId, 'ميكانيكا التربة والأساسات العميقة', 22, bhId);
    insertExpert.run('م. لمياء فؤاد (استشاري تجريبي)', elecId, 'أنظمة الطاقة الشمسية والشبكات الذكية', 15, bhId);

    // 15. Careers, Grants & Tenders
    const insertCareer = db.prepare(
      'INSERT INTO career_opportunities (opportunity_type, title_ar, organization_name, division_id, governorate_id, requirements_ar, deadline_date, external_apply_url, service_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertCareer.run('JOB', 'مهندس موقع مدني - مشروعات مرافق مياه الشرب', 'شركة الدلتا للمقاولات (تجريبي)', civilId, bhId, 'خبرة من 3 إلى 5 سنوات في شبكات المياه والصرف.', '2026-12-30', 'https://example.org/apply/civil-bh-01', 'JOB-BH-001');
    insertCareer.run('SUMMER_TRAINING', 'برنامج التدريب الصيفي لطلاب كليات الهندسة بشركات الغزل والنسيج بكفر الدوار', 'مجمع مصانع كفر الدوار (تجريبي)', elecId, bhId, 'طلاب الفرقة الثالثة والرابعة بتقدير جيد فأعلى.', '2027-05-01', 'https://example.org/apply/train-kd-02', 'TRN-BH-002');
    insertCareer.run('GRANT_FUNDING', 'منحة دعم المشروعات الهندسية الخضراء والابتكار البيئي 2026', 'مبادرة التمويل التنموي (جهة خارجية)', archId, bhId, 'مشروعات ناشئة في تدوير المخلفات الزراعية والطاقة النظيفة بالبحيرة. التقديم عبر الرابط الرسمي للجهة المانحة فقط.', '2026-12-28', 'https://example.org/grants/green-delta-2026', 'GRT-BH-003');

    db.prepare(
      `INSERT INTO cv_profiles (member_id, headline_ar, years_experience, skills_csv, summary_ar, is_public_to_employers)
       VALUES (?, 'مهندس مدني - إدارة مشروعات وبنية تحتية', 6, 'AutoCAD, Primavera P6, تنفيذ شبكات, إدارة عقود', 'خبرة ميدانية في مشروعات البنية التحتية بمحافظة البحيرة.', 1)`
    ).run(memberId);

    const insertTender = db.prepare(
      'INSERT INTO tenders_b2b (post_type, title_ar, publisher_name, division_id, governorate_id, locality_id, details_ar, deadline_date, contact_channel, service_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertTender.run('TENDER', 'مناقصة توريد وتركيب لوحات توزيع كهربائية لمصنع تعبئة بالنوبارية', 'شركة النوبارية للصناعات الغذائية (تجريبي)', elecId, bhId, getLocId('BH-NUBARIA'), 'كراسة الشروط تُسحب من مقر الشركة بالنوبارية. المنصة دليل فرص غير مالي.', '2026-12-25', 'tenders@nubaria-demo.eg | 01095550011', 'TEN-BH-001');
    insertTender.run('SUBCONTRACTOR', 'مطلوب مقاول باطن لأعمال الخرسانة والعزل بمشروع سكني بدمنهور', 'مكتب النيل للاستشارات الهندسية (تجريبي)', civilId, bhId, damanhourId, 'مساحة إجمالية 2400 م2، يشترط سابقة أعمال موثقة.', '2026-12-20', '01095550022', 'B2B-BH-002');

    // 16. Social & Volunteer Convoys
    const insertSocial = db.prepare(
      'INSERT INTO social_activities (activity_type, title_ar, governorate_id, location_text, starts_at, terms_ar, capacity, registered_count, service_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertSocial.run('TRIP_RESORT', 'رحلة عائلية ليوم واحد بمدينة رشيد الأثرية والرحلة النيلية', bhId, 'رشيد - التجمع أمام مقر النقابة بدمنهور', '2026-12-19T08:00:00', 'حجز مبدئي غير مالي؛ تُستكمل إجراءات التأكيد عبر اللجنة الاجتماعية.', 50, 0, 'SOC-BH-TRP-01');
    insertSocial.run('VOLUNTEER_CONVOY', 'قافلة هندسية وبيئية لتأهيل شبكات المياه بقرى مركز أبو حمص', bhId, 'مركز أبو حمص - البحيرة', '2026-12-26T09:00:00', 'مشاركة تطوعية للمهندسين في المعاينة الفنية ورفع الكفاءة.', 30, 0, 'SOC-BH-VOL-02');

    // 17. Sample Complaint & Vendor Suggestion
    db.prepare(
      "INSERT INTO complaints (reporter_user_id, logged_by_agent_id, vendor_id, governorate_id, complaint_type, description_ar, status) VALUES (?, ?, ?, ?, 'SUPPORT_TICKET', 'استفسار ومتابعة تجريبية حول شروط خصم الأشعة المقطعية.', 'OPEN')"
    ).run(memberUserId, supportId, eliteVendorId, bhId);

    db.prepare(
      "INSERT INTO vendor_suggestions (suggested_by_user_id, governorate_id, locality_id, vendor_name, sector, phone, address_text, notes_ar) VALUES (?, ?, ?, 'مركز الدلتا لطب العيون (مقترح)', 'MEDICAL', '01098887766', 'شارع عبد السلام الشاذلي، دمنهور', 'نأمل التعاقد معه لتغطية تخصص العيون بدمنهور')"
    ).run(memberUserId, bhId, damanhourId);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
