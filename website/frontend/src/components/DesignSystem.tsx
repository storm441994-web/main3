import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  X,
} from 'lucide-react';
import {
  BEHEIRA_SYNDICATE_LOGO_SVG,
  COMMITTEE_LOGOS_SVG,
  buildWhatsAppInquiryUrl,
  type CommitteeLogoKey,
} from '@syndicate/shared';

export function BeheiraLogo({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: BEHEIRA_SYNDICATE_LOGO_SVG }}
    />
  );
}

export function CommitteeLogo({
  logoKey,
  className = 'w-12 h-12',
}: {
  logoKey: string;
  className?: string;
}) {
  const entry = COMMITTEE_LOGOS_SVG[logoKey as CommitteeLogoKey] ?? COMMITTEE_LOGOS_SVG.SCIENTIFIC;
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: entry.svg }}
    />
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-[#0F2744] text-white hover:bg-[#1E3A5F] disabled:opacity-50',
    secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-300',
    gold: 'bg-[#C59B27] text-white hover:bg-[#9A7414]',
    danger: 'bg-red-700 text-white hover:bg-red-800',
    ghost: 'bg-transparent text-slate-700 hover:bg-slate-100',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const styles: Record<string, string> = {
    LIVE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    ACTIVE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    VALID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    PUBLISHED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    UNDER_REVIEW: 'bg-blue-50 text-blue-800 border-blue-200',
    AWAITING_SIGNATURE: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    DATA_COMPLETION: 'bg-slate-100 text-slate-700 border-slate-300',
    DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
    NEEDS_CORRECTION: 'bg-orange-50 text-orange-800 border-orange-200',
    REJECTED: 'bg-red-50 text-red-800 border-red-200',
    REVOKED: 'bg-red-50 text-red-800 border-red-200',
    EXPIRED: 'bg-red-50 text-red-800 border-red-200',
    SUSPENDED: 'bg-red-50 text-red-800 border-red-200',
  };
  const labels: Record<string, string> = {
    LIVE: 'معتمد ومنشور',
    APPROVED: 'معتمد',
    ACTIVE: 'ساري ومفعل',
    VALID: 'صالح للاستخدام',
    PUBLISHED: 'منشور',
    PENDING: 'قيد المراجعة',
    PENDING_VERIFICATION: 'بانتظار التحقق النقابي',
    UNDER_REVIEW: 'قيد المراجعة النقابية',
    AWAITING_SIGNATURE: 'بانتظار التوقيع والختم',
    DATA_COMPLETION: 'استكمال البيانات',
    DRAFT: 'مسودة',
    NEEDS_CORRECTION: 'مطلوب استيفاء',
    REJECTED: 'مرفوض',
    REVOKED: 'ملغى',
    EXPIRED: 'منتهي',
    SUSPENDED: 'موقوف',
  };
  const cls = styles[status] ?? 'bg-slate-100 text-slate-800 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label ?? labels[status] ?? status}
    </span>
  );
}

export function WhatsAppButton({
  phone,
  entityName,
  serviceName,
  serviceCode,
  label = 'استفسر عبر واتساب',
  className = '',
}: {
  phone: string;
  entityName: string;
  serviceName: string;
  serviceCode: string;
  label?: string;
  className?: string;
}) {
  const url = buildWhatsAppInquiryUrl({ phone, entityName, serviceName, serviceCode });
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors ${className}`}
    >
      <MessageCircle className="w-4 h-4" />
      <span>{label}</span>
    </a>
  );
}

export function LoadingState({ text = 'جاري تحميل البيانات...' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-600 gap-3">
      <Loader2 className="w-7 h-7 animate-spin text-[#0F2744]" />
      <p className="text-sm font-medium">{text}</p>
    </div>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-8 text-center">
      <p className="font-bold text-slate-800">{title}</p>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
  );
}

export function ErrorBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-sm">
      <div className="flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-red-700 hover:text-red-900">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-sm">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-emerald-700 hover:text-emerald-900">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-bold text-lg text-[#0F2744]">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
