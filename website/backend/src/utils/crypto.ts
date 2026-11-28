import crypto from 'node:crypto';
import { ENV } from '../config/env.js';
import type { RoleCode } from '@syndicate/shared';

export interface AuthTokenPayload {
  sub: number;
  email: string;
  role: RoleCode;
  governorateId: number | null;
  committeeId: number | null;
  vendorId: number | null;
  memberId: number | null;
  mfaVerified: boolean;
  exp: number;
}

export interface QrTokenPayload {
  jti: string;
  passId: number;
  offerId: number | null;
  holderType: 'MEMBER' | 'FAMILY_MEMBER';
  iat: number;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function hashNationalId(nationalId: string): string {
  return crypto
    .createHmac('sha256', ENV.NATIONAL_ID_PEPPER)
    .update(nationalId.trim())
    .digest('hex');
}

export function maskNationalId(nationalId: string): string {
  const clean = nationalId.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signJwt(payload: Omit<AuthTokenPayload, 'exp'>, ttlSeconds = 8 * 3600): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', ENV.JWT_SECRET).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', ENV.JWT_SECRET).update(`${header}.${body}`).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(body)) as AuthTokenPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Signs a short-lived QR entitlement token.
 * NEVER embeds National ID or kinship documents inside the QR payload.
 */
export function signQrToken(payload: Omit<QrTokenPayload, 'iat' | 'exp'>, ttlSeconds = ENV.QR_TOKEN_TTL_SECONDS): {
  token: string;
  payload: QrTokenPayload;
} {
  const now = Math.floor(Date.now() / 1000);
  const full: QrTokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(full));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', ENV.QR_HMAC_SECRET).update(encoded).digest()
  );
  return { token: `SYNQR1.${encoded}.${sig}`, payload: full };
}

export function verifyQrTokenSignature(token: string): {
  valid: boolean;
  expired?: boolean;
  payload?: QrTokenPayload;
} {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'SYNQR1') {
      return { valid: false };
    }
    const [, encoded, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', ENV.QR_HMAC_SECRET).update(encoded).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }
    const payload = JSON.parse(base64UrlDecode(encoded)) as QrTokenPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, expired: true, payload };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

/**
 * Generates and verifies RFC 6238 TOTP MFA codes (6 digits, 30s window) for admin accounts.
 */
export function generateTotpCode(secretHex: string, windowOffset = 0): string {
  const counter = Math.floor(Date.now() / 1000 / 30) + windowOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', Buffer.from(secretHex, 'hex')).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1000000;
  return String(code).padStart(6, '0');
}

export function verifyTotpCode(secretHex: string, inputCode: string): boolean {
  const clean = inputCode.trim();
  if (!/^\d{6}$/.test(clean)) return false;
  for (const offset of [-1, 0, 1]) {
    if (generateTotpCode(secretHex, offset) === clean) {
      return true;
    }
  }
  return false;
}
