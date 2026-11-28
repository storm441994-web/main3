import React, { useEffect, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Eye,
  FileCheck2,
  Lock,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ADMIN_ROLES } from '@syndicate/shared';
import { apiRequest, openPrivateFile, saveSession, type SessionUser } from '../api/client';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  StatusBadge,
  SuccessBanner,
} from '../components/DesignSystem';

export function AdminDashboard({
  user,
  governorates,
  onLoginSuccess,
}: {
  user: SessionUser | null;
  governorates: Array<any>;
  onLoginSuccess: (u: SessionUser) => void;
}) {
  const [email, setEmail] = useState('superadmin@demo.syndicate.eg');
  const [password, setPassword] = useState('Demo@2026!');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaPrompt, setMfaPrompt] = useState(false);

  const [tab, setTab] = useState<'lookup' | 'contracts' | 'family' | 'complaints' | 'audit'>('lookup');
  const [stats, setStats] = useState<any>(null);
  const [searchQ, setSearchQ] = useState('أشعة دمنهور');
  const [searchResults, setSearchResults] = useState<{ count: number; elapsedMs: number; results: Array<any> } | null>(null);
  const [contracts, setContracts] = useState<Array<any>>([]);
  const [offerChanges, setOfferChanges] = useState<Array<any>>([]);
  const [familyVerifications, setFamilyVerifications] = useState<Array<any>>([]);
  const [complaints, setComplaints] = useState<Array<any>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<any>>([]);
  const [decisionReasons, setDecisionReasons] = useState<Record<number, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isAdmin = user && ADMIN_ROLES.includes(user.role);

  const loadDashboard = async () => {
    if (!isAdmin) return;
    setError(null);
    try {
      const sRes = await apiRequest<{ stats: any }>('/admin/stats');
      setStats(sRes.stats);

      if (tab === 'lookup') {
        const res = await apiRequest<any>(`/admin/search?q=${encodeURIComponent(searchQ)}`);
        setSearchResults(res);
      } else if (tab === 'contracts') {
        const [cRes, ocRes] = await Promise.all([
          apiRequest<{ contracts: Array<any> }>('/admin/contracts').catch(() => ({ contracts: [] })),
          apiRequest<{ changeRequests: Array<any> }>('/admin/offer-changes').catch(() => ({ changeRequests: [] })),
        ]);
        setContracts(cRes.contracts);
        setOfferChanges(ocRes.changeRequests);
      } else if (tab === 'family') {
        const res = await apiRequest<{ verifications: Array<any> }>('/admin/family-verifications');
        setFamilyVerifications(res.verifications);
      } else if (tab === 'complaints') {
        const res = await apiRequest<{ complaints: Array<any> }>('/complaints');
        setComplaints(res.complaints);
      } else if (tab === 'audit') {
        const res = await apiRequest<{ logs: Array<any> }>('/admin/audit-logs');
        setAuditLogs(res.logs);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user, tab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<any>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, mfaCode: mfaCode || undefined }),
      });
      if (res.mfaRequired) {
        setMfaPrompt(true);
        return;
      }
      saveSession(res.token, res.user);
      onLoginSuccess(res.user);
      setMfaPrompt(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const fetchDemoMfaHint = async () => {
    try {
      const res = await apiRequest<{ currentTotpCode: string }>(
        `/auth/demo-totp-hint?email=${encodeURIComponent(email)}`
      );
      setMfaCode(res.currentTotpCode);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<any>(`/admin/search?q=${encodeURIComponent(searchQ)}`);
      setSearchResults(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const copyReply = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const decideContract = async (contractId: number, decision: 'LIVE' | 'NEEDS_CORRECTION' | 'REJECTED') => {
    const reason = decisionReasons[contractId] || (decision === 'LIVE' ? 'تمت مطابقة العقد والبيانات واعتماده رسمياً' : 'يرجى استيفاء المستندات المطلوبة');
    try {
      const res = await apiRequest<any>(`/admin/contracts/${contractId}/decisions`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason }),
      });
      setSuccess(res.message);
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const decideFamily = async (verId: number, decision: 'APPROVED' | 'NEEDS_CORRECTION' | 'REJECTED') => {
    const reason = decisionReasons[verId] || (decision === 'APPROVED' ? 'تمت مطابقة وثيقة القرابة واعتماد الأهلية' : 'يرجى إعادة رفع مستند أوضح');
    try {
      const res = await apiRequest<any>(`/admin/family-verifications/${verId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason }),
      });
      setSuccess(res.message);
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const decideOfferChange = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await apiRequest(`/admin/offer-changes/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason: decision === 'APPROVED' ? 'تم اعتماد تعديل العرض' : 'تم رفض التعديل' }),
      });
      setSuccess('تم تحديث حالة طلب تعديل العرض');
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Lock className="w-7 h-7 text-[#0F2744]" />
            <div>
              <h1 className="text-xl font-extrabold text-[#0F2744]">لوحة الإدارة وخدمة الأعضاء (MFA)</h1>
              <p className="text-xs text-slate-600">تتطلب المصادقة متعددة العوامل + عزل الصلاحيات على الخادم</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#F7EFE0]/70 border border-[#C59B27]/40 text-xs text-slate-800 space-y-1">
            <p className="font-bold">حسابات إدارية تجريبية (كلمة المرور للجميع: Demo@2026!):</p>
            <p>• مدير عام: <strong>superadmin@demo.syndicate.eg</strong></p>
            <p>• مدير البحيرة: <strong>beheira.admin@demo.syndicate.eg</strong></p>
            <p>• مسؤول تعاقدات: <strong>reviewer@demo.syndicate.eg</strong></p>
            <p>• خدمة الأعضاء: <strong>support@demo.syndicate.eg</strong></p>
          </div>

          {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            {mfaPrompt && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                <p className="text-xs font-bold text-blue-950">أدخل رمز المصادقة الثنائية (6 أرقام TOTP):</p>
                <div className="flex gap-2">
                  <input
                    required
                    placeholder="000000"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    className="flex-1 border border-blue-300 rounded-lg px-3 py-2 font-mono text-center"
                  />
                  <Button type="button" variant="secondary" size="sm" onClick={fetchDemoMfaHint}>
                    توليد رمز تجريبي
                  </Button>
                </div>
              </div>
            )}
            <Button type="submit" className="w-full">{mfaPrompt ? 'تأكيد الدخول بالرمز' : 'تسجيل الدخول الإداري'}</Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F2744]">لوحة الإدارة المركزية والاستعلام الفوري</h1>
          <p className="text-xs text-slate-600 mt-1">
            الدور النشط: <StatusBadge status="ACTIVE" label={user.role} />
            {user.governorateId && ` • النطاق الجغرافي: ${governorates.find((g) => g.id === user.governorateId)?.name_ar ?? user.governorateId}`}
          </p>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <p className="text-lg font-extrabold text-[#0F2744]">{stats.liveVendors}</p>
              <p className="text-[11px] text-slate-500">مورد معتمد</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <p className="text-lg font-extrabold text-blue-700">{stats.pendingContracts}</p>
              <p className="text-[11px] text-slate-500">عقود للمراجعة</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <p className="text-lg font-extrabold text-amber-700">{stats.pendingFamily}</p>
              <p className="text-[11px] text-slate-500">طلبات أسرة</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <p className="text-lg font-extrabold text-red-700">{stats.openComplaints}</p>
              <p className="text-[11px] text-slate-500">بلاغات مفتوحة</p>
            </div>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button size="sm" variant={tab === 'lookup' ? 'primary' : 'secondary'} onClick={() => setTab('lookup')}>
          <Search className="w-4 h-4" />
          <span>الاستعلام الفوري وواتساب</span>
        </Button>
        {['SUPER_ADMIN', 'GOVERNORATE_ADMIN', 'CONTRACT_REVIEWER'].includes(user.role) && (
          <Button size="sm" variant={tab === 'contracts' ? 'primary' : 'secondary'} onClick={() => setTab('contracts')}>
            <FileCheck2 className="w-4 h-4" />
            <span>مراجعة العقود والعروض</span>
          </Button>
        )}
        {['SUPER_ADMIN', 'GOVERNORATE_ADMIN'].includes(user.role) && (
          <Button size="sm" variant={tab === 'family' ? 'primary' : 'secondary'} onClick={() => setTab('family')}>
            <Users className="w-4 h-4" />
            <span>اعتماد الأسرة والقرابة</span>
          </Button>
        )}
        <Button size="sm" variant={tab === 'complaints' ? 'primary' : 'secondary'} onClick={() => setTab('complaints')}>
          <ShieldAlert className="w-4 h-4" />
          <span>البلاغات</span>
        </Button>
        {['SUPER_ADMIN', 'GOVERNORATE_ADMIN'].includes(user.role) && (
          <Button size="sm" variant={tab === 'audit' ? 'primary' : 'secondary'} onClick={() => setTab('audit')}>
            <span>سجل التدقيق</span>
          </Button>
        )}
      </div>

      {/* Quick Lookup & WhatsApp Formatted Reply */}
      {tab === 'lookup' && (
        <div className="space-y-4">
          <Card className="p-4">
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="مثال: أشعة دمنهور، رحلة، منحة، كفر الدوار..."
                  className="w-full border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-sm"
                />
              </div>
              <Button type="submit">بحث لحظي</Button>
            </form>
            {searchResults && (
              <p className="text-xs text-slate-500 mt-2">
                تم العثور على <strong>{searchResults.count}</strong> نتيجة خلال <strong>{searchResults.elapsedMs} مللي ثانية</strong> (تطبيع عربي للهمزات والتاء المربوطة)
              </p>
            )}
          </Card>

          {searchResults?.results.length === 0 ? (
            <EmptyState title="لا توجد نتائج مطابقة" subtitle="جرّب كلمة مفتاحية أخرى مثل: أشعة دمنهور، تحاليل، رحلة، منحة" />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {searchResults?.results.map((r) => {
                const key = `${r.type}-${r.id}-${r.serviceCode}`;
                return (
                  <Card key={key} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status="LIVE" label={r.typeLabelAr} />
                      <span className="text-xs font-mono text-slate-500">{r.serviceCode}</span>
                    </div>
                    <h3 className="font-bold text-sm text-[#0F2744]">{r.title}</h3>
                    <p className="text-xs text-slate-600">{r.subtitle}</p>
                    <pre className="text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 whitespace-pre-wrap font-sans text-slate-800">
                      {r.whatsappReply}
                    </pre>
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => copyReply(key, r.whatsappReply)}
                    >
                      {copiedId === key ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                      <span>{copiedId === key ? 'تم النسخ للواتساب' : 'نسخ رد منسق للواتساب'}</span>
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Contract Reviewer Workbench */}
      {tab === 'contracts' && (
        <div className="space-y-6">
          <div className="space-y-4">
            {contracts.map((c) => (
              <Card key={c.id} className="p-5 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-[#0F2744]">{c.trade_name} ({c.contract_number})</h3>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      سجل تجاري: {c.commercial_register_no} • بطاقة ضريبية: {c.tax_card_no} • منشور للجمهور: {c.is_published ? 'نعم' : 'لا'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {c.generated_pdf_file_id && (
                      <Button size="sm" variant="secondary" onClick={() => openPrivateFile(c.generated_pdf_file_id).catch((e) => setError(e.message))}>
                        <Eye className="w-3.5 h-3.5" />
                        <span>العقد المولد</span>
                      </Button>
                    )}
                    {c.signed_pdf_file_id && (
                      <Button size="sm" variant="secondary" onClick={() => openPrivateFile(c.signed_pdf_file_id).catch((e) => setError(e.message))}>
                        <Eye className="w-3.5 h-3.5" />
                        <span>العقد الموقع</span>
                      </Button>
                    )}
                  </div>
                </div>

                {c.status === 'UNDER_REVIEW' && (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                    <input
                      placeholder="سبب القرار / ملاحظات المراجعة..."
                      value={decisionReasons[c.id] ?? ''}
                      onChange={(e) => setDecisionReasons({ ...decisionReasons, [c.id]: e.target.value })}
                      className="w-full border border-blue-200 rounded-lg px-3 py-1.5 text-xs bg-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => decideContract(c.id, 'LIVE')}>اعتماد ونشر تلقائي (LIVE)</Button>
                      <Button size="sm" variant="gold" onClick={() => decideContract(c.id, 'NEEDS_CORRECTION')}>طلب استيفاء</Button>
                      <Button size="sm" variant="danger" onClick={() => decideContract(c.id, 'REJECTED')}>رفض</Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {offerChanges.length > 0 && (
            <Card className="p-5 space-y-3">
              <h3 className="font-bold text-base text-[#0F2744]">طلبات تعديل العروض المنشورة</h3>
              {offerChanges.map((oc) => (
                <div key={oc.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold">{oc.vendor_name} — {oc.service_code}</p>
                    <p>الحالي: {oc.current_service_name} ({oc.current_discount_percent}%) ← المقترح: {oc.proposed_service_name} ({oc.proposed_discount_percent}%)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={oc.status} />
                    {oc.status === 'UNDER_REVIEW' && (
                      <>
                        <Button size="sm" onClick={() => decideOfferChange(oc.id, 'APPROVED')}>اعتماد</Button>
                        <Button size="sm" variant="danger" onClick={() => decideOfferChange(oc.id, 'REJECTED')}>رفض</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {/* Family Verification Workbench */}
      {tab === 'family' && (
        <div className="space-y-3">
          {familyVerifications.map((fv) => (
            <Card key={fv.id} className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[#0F2744]">{fv.family_member_name}</h3>
                    <StatusBadge status={fv.status} />
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    المهندس: {fv.engineer_name} ({fv.syndicate_number}) • صلة القرابة: {fv.relationship} • المحافظة: {fv.governorate_name}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => openPrivateFile(fv.document_file_id).catch((e) => setError(e.message))}>
                  <Eye className="w-3.5 h-3.5" />
                  <span>فحص إثبات القرابة</span>
                </Button>
              </div>
              {fv.status === 'PENDING' && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <input
                    placeholder="ملاحظة القرار..."
                    value={decisionReasons[fv.id] ?? ''}
                    onChange={(e) => setDecisionReasons({ ...decisionReasons, [fv.id]: e.target.value })}
                    className="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <Button size="sm" onClick={() => decideFamily(fv.id, 'APPROVED')}>اعتماد وإصدار QR</Button>
                  <Button size="sm" variant="gold" onClick={() => decideFamily(fv.id, 'NEEDS_CORRECTION')}>استيفاء</Button>
                  <Button size="sm" variant="danger" onClick={() => decideFamily(fv.id, 'REJECTED')}>رفض</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Complaints */}
      {tab === 'complaints' && (
        <div className="space-y-3">
          {complaints.map((c) => (
            <Card key={c.id} className="p-4 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F2744]">{c.vendor_name ?? 'بلاغ دعم عام'}</span>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-xs text-slate-700">{c.description_ar}</p>
              <p className="text-[11px] text-slate-500">المُبلّغ: {c.reporter_name ?? '—'} • {c.governorate_name ?? ''}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2 text-right">الوقت</th>
                <th className="p-2 text-right">الفاعل</th>
                <th className="p-2 text-right">الدور</th>
                <th className="p-2 text-right">الإجراء</th>
                <th className="p-2 text-right">الكيان</th>
                <th className="p-2 text-right">النتيجة</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((l) => (
                <tr key={l.id} className="border-t border-slate-200">
                  <td className="p-2 font-mono">{l.created_at}</td>
                  <td className="p-2">{l.actor_name ?? '—'}</td>
                  <td className="p-2">{l.actor_role ?? '—'}</td>
                  <td className="p-2 font-semibold">{l.action}</td>
                  <td className="p-2">{l.entity_type} #{l.entity_id}</td>
                  <td className="p-2"><StatusBadge status={l.outcome === 'SUCCESS' ? 'APPROVED' : 'REJECTED'} label={l.outcome} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
