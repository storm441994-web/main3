import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const API_ROOT = path.resolve(__dirname, '..', '..');
export const MONOREPO_ROOT = path.resolve(API_ROOT, '..', '..');

export const ENV = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.API_PORT ?? 4000),
  SQLITE_PATH: process.env.SQLITE_PATH ?? path.join(API_ROOT, 'data', 'syndicate.db'),
  STORAGE_ROOT: process.env.STORAGE_ROOT ?? path.join(API_ROOT, 'storage'),
  JWT_SECRET: process.env.JWT_SECRET ?? 'DEMO_DEV_ONLY_REPLACE_JWT_SECRET_MIN_32_CHARS',
  QR_HMAC_SECRET: process.env.QR_HMAC_SECRET ?? 'DEMO_DEV_ONLY_REPLACE_QR_HMAC_SECRET_MIN_32_CHARS',
  NATIONAL_ID_PEPPER: process.env.NATIONAL_ID_HASH_PEPPER ?? 'DEMO_DEV_ONLY_REPLACE_PEPPER_MIN_32_CHARS',
  QR_TOKEN_TTL_SECONDS: Number(process.env.QR_TOKEN_TTL_SECONDS ?? 120),
  MAX_UPLOAD_BYTES: Number(process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024),
  DEFAULT_GOVERNORATE_CODE: process.env.DEFAULT_GOVERNORATE_CODE ?? 'BH',
  WEB_URL: process.env.WEB_URL ?? 'http://localhost:5173',
};
