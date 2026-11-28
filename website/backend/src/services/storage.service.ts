import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { ENV } from '../config/env.js';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);
const ALLOWED_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

export function validateFileSignature(buffer: Buffer, originalName: string, mimeType: string): {
  valid: boolean;
  reason?: string;
} {
  if (buffer.length === 0) {
    return { valid: false, reason: 'الملف فارغ' };
  }
  if (buffer.length > ENV.MAX_UPLOAD_BYTES) {
    return { valid: false, reason: 'حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت)' };
  }
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(mimeType)) {
    return { valid: false, reason: 'نوع الملف غير مدعوم؛ المسموح فقط PDF وPNG وJPG' };
  }
  // Magic bytes verification (NFR-09, AC-28)
  const isPdf = buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  if (ext === '.pdf' && !isPdf) return { valid: false, reason: 'محتوى الملف لا يطابق صيغة PDF' };
  if (ext === '.png' && !isPng) return { valid: false, reason: 'محتوى الملف لا يطابق صيغة PNG' };
  if ((ext === '.jpg' || ext === '.jpeg') && !isJpg) {
    return { valid: false, reason: 'محتوى الملف لا يطابق صيغة JPEG' };
  }
  return { valid: true };
}

export function savePrivateFile(
  db: DatabaseSync,
  params: {
    ownerUserId: number;
    category: 'kinship' | 'contract_signed' | 'vendor_doc';
    originalName: string;
    mimeType: string;
    buffer: Buffer;
  }
): { fileId: number; storagePath: string } {
  const validation = validateFileSignature(params.buffer, params.originalName, params.mimeType);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'ملف غير صالح');
  }

  const targetDir = path.join(ENV.STORAGE_ROOT, 'private', params.category);
  fs.mkdirSync(targetDir, { recursive: true });
  const ext = path.extname(params.originalName).toLowerCase();
  const safeName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
  const absPath = path.join(targetDir, safeName);
  fs.writeFileSync(absPath, params.buffer);

  const storagePath = path.posix.join('private', params.category, safeName);
  const res = db
    .prepare(
      `INSERT INTO file_assets (owner_user_id, visibility, category, original_name, mime_type, size_bytes, storage_path, scan_status)
       VALUES (?, 'PRIVATE', ?, ?, ?, ?, ?, 'CLEAN')`
    )
    .run(params.ownerUserId, params.category, params.originalName, params.mimeType, params.buffer.length, storagePath);

  return { fileId: Number(res.lastInsertRowid), storagePath };
}
