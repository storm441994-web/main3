-- Engineers Syndicate Digital Platform — PostgreSQL Production Migration (001)
-- Includes Arabic Full-Text Search GIN indexes & strict relational integrity.

CREATE TABLE governorates (
  id SERIAL PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL UNIQUE,
  name_en VARCHAR(120) NOT NULL,
  is_default_anchor BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_support_number VARCHAR(32),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE localities (
  id SERIAL PRIMARY KEY,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id) ON DELETE RESTRICT,
  code VARCHAR(48) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  locality_type VARCHAR(16) NOT NULL CHECK (locality_type IN ('CENTER', 'CITY', 'DISTRICT')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE(governorate_id, name_ar)
);

CREATE TABLE engineering_divisions (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL UNIQUE,
  name_en VARCHAR(120) NOT NULL
);

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  description_ar TEXT NOT NULL
);

CREATE TABLE committees (
  id SERIAL PRIMARY KEY,
  code VARCHAR(48) NOT NULL UNIQUE,
  name_ar VARCHAR(160) NOT NULL UNIQUE,
  name_en VARCHAR(160) NOT NULL,
  description_ar TEXT NOT NULL,
  governorate_id INTEGER REFERENCES governorates(id) ON DELETE SET NULL,
  logo_key VARCHAR(64) NOT NULL,
  accent_color VARCHAR(16) NOT NULL DEFAULT '#1E3A5F',
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(32) NOT NULL,
  full_name VARCHAR(200) NOT NULL,
  password_hash TEXT NOT NULL,
  role_code VARCHAR(32) NOT NULL,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret TEXT,
  status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE role_assignments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  governorate_id INTEGER REFERENCES governorates(id) ON DELETE SET NULL,
  committee_id INTEGER REFERENCES committees(id) ON DELETE SET NULL,
  vendor_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE members (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  syndicate_number VARCHAR(64) NOT NULL UNIQUE,
  national_id_hash VARCHAR(128) NOT NULL UNIQUE,
  national_id_masked VARCHAR(32) NOT NULL,
  division_id INTEGER NOT NULL REFERENCES engineering_divisions(id),
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER REFERENCES localities(id),
  address_text TEXT NOT NULL,
  membership_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  verified_against_registry BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE family_members (
  id SERIAL PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  full_name VARCHAR(200) NOT NULL,
  relationship VARCHAR(16) NOT NULL CHECK (relationship IN ('SPOUSE', 'CHILD', 'PARENT')),
  birth_date DATE,
  national_id_masked VARCHAR(32),
  eligibility_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE digital_passes (
  id SERIAL PRIMARY KEY,
  pass_code VARCHAR(64) NOT NULL UNIQUE,
  holder_type VARCHAR(16) NOT NULL CHECK (holder_type IN ('MEMBER', 'FAMILY_MEMBER')),
  member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
  family_member_id INTEGER REFERENCES family_members(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  CONSTRAINT chk_pass_xor_holder CHECK (
    (holder_type = 'MEMBER' AND member_id IS NOT NULL AND family_member_id IS NULL) OR
    (holder_type = 'FAMILY_MEMBER' AND family_member_id IS NOT NULL AND member_id IS NULL)
  )
);

CREATE TABLE service_categories (
  id SERIAL PRIMARY KEY,
  sector VARCHAR(16) NOT NULL CHECK (sector IN ('MEDICAL', 'COMMERCIAL')),
  code VARCHAR(48) NOT NULL UNIQUE,
  name_ar VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NOT NULL,
  icon_name VARCHAR(64) NOT NULL
);

CREATE TABLE vendors (
  id SERIAL PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES users(id),
  vendor_code VARCHAR(48) NOT NULL UNIQUE,
  legal_name VARCHAR(255) NOT NULL,
  trade_name VARCHAR(255) NOT NULL,
  sector VARCHAR(16) NOT NULL CHECK (sector IN ('MEDICAL', 'COMMERCIAL')),
  category_id INTEGER NOT NULL REFERENCES service_categories(id),
  commercial_register_no VARCHAR(64) NOT NULL,
  tax_card_no VARCHAR(64) NOT NULL,
  contact_name VARCHAR(160) NOT NULL,
  contact_phone VARCHAR(32) NOT NULL,
  contact_email VARCHAR(255) NOT NULL,
  whatsapp_number VARCHAR(32),
  lifecycle_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vendor_branches (
  id SERIAL PRIMARY KEY,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  locality_id INTEGER NOT NULL REFERENCES localities(id),
  branch_name VARCHAR(200) NOT NULL,
  address_text TEXT NOT NULL,
  phone VARCHAR(32) NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  working_hours VARCHAR(160),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE offers (
  id SERIAL PRIMARY KEY,
  vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  service_code VARCHAR(48) NOT NULL UNIQUE,
  service_name VARCHAR(200) NOT NULL,
  discount_percent NUMERIC(5,2) NOT NULL CHECK (discount_percent >= 0 AND discount_percent <= 100),
  terms_ar TEXT NOT NULL,
  exclusions_ar TEXT,
  eligible_holders VARCHAR(32) NOT NULL DEFAULT 'ALL',
  status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
  valid_from DATE,
  valid_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vendors_fts_ar ON vendors USING GIN (to_tsvector('arabic', trade_name || ' ' || legal_name));
CREATE INDEX idx_offers_fts_ar ON offers USING GIN (to_tsvector('arabic', service_name || ' ' || terms_ar));
CREATE INDEX idx_branches_geo ON vendor_branches (governorate_id, locality_id);
