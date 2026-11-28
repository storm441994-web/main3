export type RoleCode =
  | 'SUPER_ADMIN'
  | 'GOVERNORATE_ADMIN'
  | 'CONTRACT_REVIEWER'
  | 'COMMITTEE_EDITOR'
  | 'SUPPORT_AGENT'
  | 'VENDOR'
  | 'MEMBER';

export type VendorLifecycleStatus =
  | 'DRAFT'
  | 'DATA_COMPLETION'
  | 'AWAITING_SIGNATURE'
  | 'UNDER_REVIEW'
  | 'NEEDS_CORRECTION'
  | 'REJECTED'
  | 'LIVE'
  | 'SUSPENDED'
  | 'EXPIRED';

export const ADMIN_ROLES: RoleCode[] = [
  'SUPER_ADMIN',
  'GOVERNORATE_ADMIN',
  'CONTRACT_REVIEWER',
  'COMMITTEE_EDITOR',
  'SUPPORT_AGENT',
];

export const CONTRACT_STATE_TRANSITIONS: Record<VendorLifecycleStatus, VendorLifecycleStatus[]> = {
  DRAFT: ['DATA_COMPLETION', 'AWAITING_SIGNATURE'],
  DATA_COMPLETION: ['AWAITING_SIGNATURE'],
  AWAITING_SIGNATURE: ['UNDER_REVIEW', 'DATA_COMPLETION'],
  UNDER_REVIEW: ['LIVE', 'NEEDS_CORRECTION', 'REJECTED'],
  NEEDS_CORRECTION: ['DATA_COMPLETION', 'AWAITING_SIGNATURE', 'UNDER_REVIEW'],
  REJECTED: ['DATA_COMPLETION'],
  LIVE: ['SUSPENDED', 'EXPIRED'],
  SUSPENDED: ['UNDER_REVIEW', 'LIVE'],
  EXPIRED: ['DATA_COMPLETION', 'AWAITING_SIGNATURE'],
};

export function canTransitionContract(
  from: VendorLifecycleStatus,
  to: VendorLifecycleStatus
): boolean {
  return CONTRACT_STATE_TRANSITIONS[from]?.includes(to) ?? false;
}

export const LIFECYCLE_LABELS_AR: Record<VendorLifecycleStatus, string> = {
  DRAFT: 'مسودة تسجيل',
  DATA_COMPLETION: 'استكمال البيانات',
  AWAITING_SIGNATURE: 'بانتظار التوقيع والختم',
  UNDER_REVIEW: 'قيد المراجعة النقابية (محجوب عن الجمهور)',
  NEEDS_CORRECTION: 'مطلوب استيفاء بيانات',
  REJECTED: 'مرفوض',
  LIVE: 'معتمد ومنشور',
  SUSPENDED: 'موقوف مؤقتاً',
  EXPIRED: 'منتهي التعاقد',
};

/**
 * Contextual WhatsApp link builder (BR-08, FR-SUP-01/02).
 * Opens human support chat with pre-filled service name and code — NO automated bots.
 */
export function buildWhatsAppInquiryUrl(params: {
  phone: string;
  entityName: string;
  serviceName: string;
  serviceCode: string;
}): string {
  const digits = params.phone.replace(/[^\d]/g, '');
  const intlPhone = digits.startsWith('20') ? digits : digits.startsWith('0') ? `20${digits.slice(1)}` : `20${digits}`;
  const text = `السلام عليكم، أود الاستفسار عن خدمة: ${params.serviceName} لدى ${params.entityName} — كود الخدمة: ${params.serviceCode}. شكرًا لكم.`;
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(text)}`;
}

export function buildFormattedSupportReply(params: {
  vendorName: string;
  branchAddress: string;
  serviceName: string;
  discountPercent: number | null;
  terms: string;
  serviceCode: string;
  platformUrl: string;
}): string {
  const lines = [
    `اسم الجهة: ${params.vendorName}`,
    `الفرع والعنوان: ${params.branchAddress}`,
    `الخدمة: ${params.serviceName} (${params.serviceCode})`,
  ];
  if (params.discountPercent !== null && params.discountPercent !== undefined) {
    lines.push(`نسبة الخصم: ${params.discountPercent}%`);
  }
  lines.push(`الشروط: ${params.terms}`);
  lines.push(`رابط التفاصيل: ${params.platformUrl}`);
  return lines.join('\n');
}

/** Haversine distance in kilometers between two coordinates (FR-BEN-07). */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export const DESIGN_TOKENS = {
  colors: {
    navyPrimary: '#0F2744',
    navySecondary: '#1E3A5F',
    navyLight: '#2B517F',
    goldAccent: '#C59B27',
    goldSoft: '#F7EFE0',
    slateBg: '#F4F6F9',
    surface: '#FFFFFF',
    border: '#DCE3EC',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    success: '#0F766E',
    warning: '#B45309',
    danger: '#B91C1C',
  },
} as const;
