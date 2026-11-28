-- Engineers Syndicate Digital Platform — SQLite Relational Migration (001)
-- Enforces foreign keys, CHECK constraints, unique constraints, and non-financial domain rules.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS governorates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  is_default_anchor INTEGER NOT NULL DEFAULT 0,
  whatsapp_support_number TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS localities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  locality_type TEXT NOT NULL CHECK (locality_type IN ('CENTER', 'CITY', 'DISTRICT')),
  is_active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(governorate_id, name_ar)
);

CREATE TABLE IF NOT EXISTS engineering_divisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE CHECK (code IN (
    'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'CONTRACT_REVIEWER',
    'COMMITTEE_EDITOR', 'SUPPORT_AGENT', 'VENDOR', 'MEMBER'
  )),
  name_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS committees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  governorate_id INTEGER REFERENCES governorates(id) ON DELETE SET NULL,
  logo_key TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#1E3A5F',
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS committee_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  committee_id INTEGER NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  position_ar TEXT NOT NULL,
  division_name TEXT,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role_code TEXT NOT NULL CHECK (role_code IN (
    'SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'CONTRACT_REVIEWER',
    'COMMITTEE_EDITOR', 'SUPPORT_AGENT', 'VENDOR', 'MEMBER'
  )),
  mfa_enabled INTEGER NOT NULL DEFAULT 0,
  mfa_secret TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'PENDING')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS role_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  governorate_id INTEGER REFERENCES governorates(id) ON DELETE SET NULL,
  committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
  vendor_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Safe Demo Syndicate Membership Registry (GAP-01 placeholder for official integration)
CREATE TABLE IF NOT EXISTS syndicate_registry_demo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  syndicate_number TEXT NOT NULL UNIQUE,
  national_id_hash TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  division_id INTEGER NOT NULL REFERENCES engineering_divisions(id),
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  membership_status TEXT NOT NULL CHECK (membership_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  is_demo_record INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  syndicate_number TEXT NOT NULL UNIQUE,
  national_id_hash TEXT NOT NULL UNIQUE,
  national_id_masked TEXT NOT NULL,
  division_id INTEGER NOT NULL REFERENCES engineering_divisions(id),
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER REFERENCES localities(id),
  address_text TEXT NOT NULL,
  membership_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (membership_status IN ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'EXPIRED')),
  verified_against_registry INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS file_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('PRIVATE', 'PUBLIC')),
  category TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  scan_status TEXT NOT NULL DEFAULT 'CLEAN' CHECK (scan_status IN ('PENDING', 'CLEAN', 'REJECTED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS family_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK (relationship IN ('SPOUSE', 'CHILD', 'PARENT')),
  birth_date TEXT,
  national_id_masked TEXT,
  eligibility_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (eligibility_status IN ('PENDING', 'APPROVED', 'NEEDS_CORRECTION', 'REJECTED', 'REVOKED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS family_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  family_member_id INTEGER NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  document_file_id INTEGER NOT NULL REFERENCES file_assets(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'NEEDS_CORRECTION', 'REJECTED')),
  reviewer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decision_reason TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS digital_passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pass_code TEXT NOT NULL UNIQUE,
  holder_type TEXT NOT NULL CHECK (holder_type IN ('MEMBER', 'FAMILY_MEMBER')),
  member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
  family_member_id INTEGER REFERENCES family_members(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'SUSPENDED')),
  issued_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT,
  revoke_reason TEXT,
  CHECK (
    (holder_type = 'MEMBER' AND member_id IS NOT NULL AND family_member_id IS NULL) OR
    (holder_type = 'FAMILY_MEMBER' AND family_member_id IS NOT NULL AND member_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS service_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sector TEXT NOT NULL CHECK (sector IN ('MEDICAL', 'COMMERCIAL')),
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  vendor_code TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  trade_name TEXT NOT NULL,
  sector TEXT NOT NULL CHECK (sector IN ('MEDICAL', 'COMMERCIAL')),
  category_id INTEGER NOT NULL REFERENCES service_categories(id),
  commercial_register_no TEXT NOT NULL,
  tax_card_no TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  whatsapp_number TEXT,
  lifecycle_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (lifecycle_status IN (
    'DRAFT', 'DATA_COMPLETION', 'AWAITING_SIGNATURE', 'UNDER_REVIEW',
    'NEEDS_CORRECTION', 'REJECTED', 'LIVE', 'SUSPENDED', 'EXPIRED'
  )),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vendor_branches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER NOT NULL REFERENCES localities(id),
  branch_name TEXT NOT NULL,
  address_text TEXT NOT NULL,
  phone TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  working_hours TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS contract_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version_code TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  body_template_ar TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_demo_template INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contracts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  template_id INTEGER NOT NULL REFERENCES contract_templates(id),
  contract_number TEXT NOT NULL UNIQUE,
  version_no INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN (
    'DRAFT', 'DATA_COMPLETION', 'AWAITING_SIGNATURE', 'UNDER_REVIEW',
    'NEEDS_CORRECTION', 'REJECTED', 'LIVE', 'SUSPENDED', 'EXPIRED'
  )),
  data_snapshot_json TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  generated_pdf_file_id INTEGER REFERENCES file_assets(id),
  signed_pdf_file_id INTEGER REFERENCES file_assets(id),
  commercial_doc_file_id INTEGER REFERENCES file_assets(id),
  tax_doc_file_id INTEGER REFERENCES file_assets(id),
  submitted_at TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS review_decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contract_id INTEGER NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  reviewer_user_id INTEGER NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'NEEDS_CORRECTION', 'REJECTED', 'SUSPENDED')),
  reason_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  contract_id INTEGER REFERENCES contracts(id) ON DELETE SET NULL,
  service_code TEXT NOT NULL UNIQUE,
  service_name TEXT NOT NULL,
  discount_percent REAL NOT NULL CHECK (discount_percent >= 0 AND discount_percent <= 100),
  terms_ar TEXT NOT NULL,
  exclusions_ar TEXT,
  eligible_holders TEXT NOT NULL DEFAULT 'ALL' CHECK (eligible_holders IN ('ALL', 'MEMBER_ONLY', 'FAMILY_INCLUDED')),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'UNDER_REVIEW', 'LIVE', 'SUSPENDED', 'EXPIRED')),
  valid_from TEXT,
  valid_until TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offer_branches (
  offer_id INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  branch_id INTEGER NOT NULL REFERENCES vendor_branches(id) ON DELETE CASCADE,
  PRIMARY KEY (offer_id, branch_id)
);

CREATE TABLE IF NOT EXISTS offer_change_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  proposed_service_name TEXT NOT NULL,
  proposed_discount_percent REAL NOT NULL CHECK (proposed_discount_percent >= 0 AND proposed_discount_percent <= 100),
  proposed_terms_ar TEXT NOT NULL,
  proposed_exclusions_ar TEXT,
  status TEXT NOT NULL DEFAULT 'UNDER_REVIEW' CHECK (status IN ('UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  reviewer_user_id INTEGER REFERENCES users(id),
  decision_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS qr_tokens (
  jti TEXT PRIMARY KEY,
  pass_id INTEGER NOT NULL REFERENCES digital_passes(id) ON DELETE CASCADE,
  offer_id INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  issued_by_user_id INTEGER NOT NULL REFERENCES users(id),
  issued_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'USED', 'REVOKED', 'EXPIRED'))
);

CREATE TABLE IF NOT EXISTS verification_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pass_id INTEGER REFERENCES digital_passes(id) ON DELETE SET NULL,
  jti TEXT,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id),
  branch_id INTEGER NOT NULL REFERENCES vendor_branches(id),
  offer_id INTEGER REFERENCES offers(id),
  verifier_user_id INTEGER NOT NULL REFERENCES users(id),
  result TEXT NOT NULL CHECK (result IN ('VALID', 'INVALID', 'EXPIRED', 'REVOKED', 'SCOPE_MISMATCH')),
  failure_code TEXT,
  verified_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS news_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
  governorate_id INTEGER REFERENCES governorates(id) ON DELETE SET NULL,
  item_type TEXT NOT NULL CHECK (item_type IN ('NEWS', 'BOARD_DECISION', 'ANNOUNCEMENT', 'ACHIEVEMENT_REPORT')),
  title_ar TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED')),
  author_user_id INTEGER REFERENCES users(id),
  published_at TEXT DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER REFERENCES localities(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('SEMINAR', 'TRAINING', 'FIELD_VISIT', 'COUNCIL_MEETING')),
  title_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  location_text TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  booking_mode TEXT NOT NULL CHECK (booking_mode IN ('INTERNAL', 'EXTERNAL_LINK', 'WHATSAPP')),
  external_booking_url TEXT,
  capacity INTEGER CHECK (capacity IS NULL OR capacity >= 0),
  booked_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED')),
  service_code TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS event_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(event_id, member_id)
);

CREATE TABLE IF NOT EXISTS educational_resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  track TEXT NOT NULL CHECK (track IN ('BASIC_SECONDARY', 'FUTURE_SKILLS', 'ACADEMIC_GUIDANCE')),
  grade_level TEXT NOT NULL,
  subject_ar TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  resource_url TEXT,
  license_status TEXT NOT NULL DEFAULT 'OPEN_LICENSE' CHECK (license_status IN ('OPEN_LICENSE', 'SYNDICATE_OWNED', 'PENDING_CLEARANCE')),
  governorate_id INTEGER REFERENCES governorates(id),
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS honor_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_name TEXT NOT NULL,
  parent_engineer_name TEXT NOT NULL,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  category TEXT NOT NULL CHECK (category IN ('ACADEMIC_EXCELLENCE', 'SPORTS', 'DISTINGUISHED_ENGINEER')),
  achievement_ar TEXT NOT NULL,
  year INTEGER NOT NULL,
  is_minor INTEGER NOT NULL DEFAULT 1,
  guardian_consent_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PENDING', 'PUBLISHED', 'ARCHIVED'))
);

CREATE TABLE IF NOT EXISTS library_resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('ENGINEERING_CODE', 'TECHNICAL_GUIDE', 'PROJECT_ARCHIVE', 'TRAINING_GUIDE', 'FAMILY_CULTURE')),
  division_id INTEGER REFERENCES engineering_divisions(id),
  governorate_id INTEGER REFERENCES governorates(id),
  title_ar TEXT NOT NULL,
  author_or_source TEXT NOT NULL,
  edition_version TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  license_status TEXT NOT NULL CHECK (license_status IN ('OPEN_LICENSE', 'SYNDICATE_APPROVED', 'RESTRICTED_REFERENCE')),
  download_allowed INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS experts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  division_id INTEGER NOT NULL REFERENCES engineering_divisions(id),
  specialty_ar TEXT NOT NULL,
  years_experience INTEGER NOT NULL,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS expert_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  expert_id INTEGER NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  subject_ar TEXT NOT NULL,
  question_ar TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'REVIEWED', 'ANSWERED', 'CLOSED')),
  answer_ar TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS career_opportunities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opportunity_type TEXT NOT NULL CHECK (opportunity_type IN ('JOB', 'SUMMER_TRAINING', 'VOCATIONAL_TRAINING', 'STARTUP_CONTEST', 'GRANT_FUNDING')),
  title_ar TEXT NOT NULL,
  organization_name TEXT NOT NULL,
  division_id INTEGER REFERENCES engineering_divisions(id),
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  requirements_ar TEXT NOT NULL,
  deadline_date TEXT NOT NULL,
  external_apply_url TEXT NOT NULL,
  service_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'EXPIRED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cv_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL UNIQUE REFERENCES members(id) ON DELETE CASCADE,
  headline_ar TEXT NOT NULL,
  years_experience INTEGER NOT NULL DEFAULT 0,
  skills_csv TEXT NOT NULL,
  summary_ar TEXT NOT NULL,
  is_public_to_employers INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tenders_b2b (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_type TEXT NOT NULL CHECK (post_type IN ('TENDER', 'RFQ', 'SUBCONTRACTOR', 'TEAM_COMPLETION', 'MATERIAL_SUPPLY')),
  title_ar TEXT NOT NULL,
  publisher_name TEXT NOT NULL,
  division_id INTEGER REFERENCES engineering_divisions(id),
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER REFERENCES localities(id),
  details_ar TEXT NOT NULL,
  deadline_date TEXT NOT NULL,
  contact_channel TEXT NOT NULL,
  service_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS social_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('TRIP_RESORT', 'SPORTS_CLUB', 'COMMUNITY_INITIATIVE', 'VOLUNTEER_CONVOY')),
  title_ar TEXT NOT NULL,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  location_text TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  terms_ar TEXT NOT NULL,
  capacity INTEGER,
  registered_count INTEGER NOT NULL DEFAULT 0,
  service_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'))
);

CREATE TABLE IF NOT EXISTS social_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity_id INTEGER NOT NULL REFERENCES social_activities(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  companions_count INTEGER NOT NULL DEFAULT 0 CHECK (companions_count >= 0 AND companions_count <= 10),
  status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(activity_id, member_id)
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  logged_by_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
  branch_id INTEGER REFERENCES vendor_branches(id) ON DELETE SET NULL,
  offer_id INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  governorate_id INTEGER REFERENCES governorates(id),
  complaint_type TEXT NOT NULL CHECK (complaint_type IN ('DISCOUNT_NON_COMPLIANCE', 'SERVICE_QUALITY', 'SUPPORT_TICKET')),
  description_ar TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  resolution_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vendor_suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  suggested_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER REFERENCES localities(id),
  vendor_name TEXT NOT NULL,
  sector TEXT NOT NULL CHECK (sector IN ('MEDICAL', 'COMMERCIAL')),
  phone TEXT,
  address_text TEXT,
  notes_ar TEXT,
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'ONBOARDED', 'DECLINED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  governorate_id INTEGER,
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'DENIED', 'FAILED')),
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_localities_gov ON localities(governorate_id);
CREATE INDEX IF NOT EXISTS idx_vendors_status_pub ON vendors(lifecycle_status, is_published);
CREATE INDEX IF NOT EXISTS idx_branches_gov_loc ON vendor_branches(governorate_id, locality_id);
CREATE INDEX IF NOT EXISTS idx_offers_status_code ON offers(status, service_code);
CREATE INDEX IF NOT EXISTS idx_news_status_gov ON news_items(status, governorate_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor_time ON audit_logs(actor_user_id, created_at);
