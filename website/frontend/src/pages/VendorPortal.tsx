import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileDown,
  FileText,
  QrCode,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { LIFECYCLE_LABELS_AR, type VendorLifecycleStatus } from '@syndicate/shared';
import { apiRequest, openPrivateFile, saveSession, type SessionUser } from '../api/client';
import {
  Button,
  Card,
  Dialog,
  ErrorBanner,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '../components/DesignSystem';

export function VendorPortal({
  user,
  governorates,
  onLoginSuccess,
}: {
  user: SessionUser | null;
  governorates: Array<any>;
  onLoginSuccess: (u: SessionUser) => void;
}) {
  const [email, setEmail] = useState('vendor.damanhour@demo.syndicate.eg');
  const [password, setPassword] = useState('Demo@2026!');
  const [categories, setCategories] = useState<Array<any>>([]);
  const [localities, setLocalities] = useState<Array<any>>([]);
  const [applications, setApplications] = useState<Array<any>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Onboarding wizard form
  const [showWizard, setShowWizard] = useState(false);
  const [form, setForm] = useState({
    legalName: '',
    tradeName: '',
    sector: 'MEDICAL' as 'MEDICAL' | 'COMMERCIAL',
    categoryId: '1',
    commercialRegisterNo: '',
    taxCardNo: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    branchGovId: String(governorates[0]?.id ?? 1),
    branchLocId: '1',
    branchName: 'الفرع الرئيسي',
    addressText: '',
    serviceName: '',
    discountPercent: 20,
    termsAr: 'يسري الخصم لحاملي البطاقة الرقمية المعتمدة للمهندس والأسرة.',
  });

  const [signedFiles, setSignedFiles] = useState<Record<number, File | null>>({});
  const [changeDialog, setChangeDialog] = useState<{ offer: any } | null>(null);
  const [changeForm, setChangeForm] = useState({
    proposedServiceName: '',
    proposedDiscountPercent: 15,
    proposedTermsAr: '',
  });

  // Branch QR Verifier
  const [verifyBranchId, setVerifyBranchId] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [verifyResult, setVerifyResult] = useState<any | null>(null);

  useEffect(() => {
    apiRequest<{ categories: Array<any> }>('/categories')
      .then((d) => setCategories(d.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    apiRequest<{ localities: Array<any> }>(`/geography/localities?governorateId=${form.branchGovId}`)
      .then((d) => {
        setLocalities(d.localities);
        if (d.localities[0]) setForm((f) => ({ ...f, branchLocId: String(d.localities[0].id) }));
      })
      .catch(() => {});
  }, [form.branchGovId]);

  const loadVendorData = async () => {
    if (!user || user.role !== 'VENDOR') return;
    setLoading(true);
    try {
      const res = await apiRequest<{ applications: Array<any> }>('/vendor/my-applications');
      setApplications(res.applications);
      const firstLiveBranch = res.applications
        .filter((a) => a.lifecycle_status === 'LIVE')
        .flatMap((a) => a.branches)[0];
      if (firstLiveBranch && !verifyBranchId) {
        setVerifyBranchId(String(firstLiveBranch.id));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendorData();
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: SessionUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(res.token, res.user);
      onLoginSuccess(res.user);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/vendor/applications', {
        method: 'POST',
        body: JSON.stringify({
          legalName: form.legalName,
          tradeName: form.tradeName,
          sector: form.sector,
          categoryId: Number(form.categoryId),
          commercialRegisterNo: form.commercialRegisterNo,
          taxCardNo: form.taxCardNo,
          contactName: form.contactName,
          contactPhone: form.contactPhone,
          contactEmail: form.contactEmail,
          branches: [
            {
              governorateId: Number(form.branchGovId),
              localityId: Number(form.branchLocId),
              branchName: form.branchName,
              addressText: form.addressText,
              phone: form.contactPhone,
            },
          ],
          offers: [
            {
              serviceName: form.serviceName,
              discountPercent: Number(form.discountPercent),
              termsAr: form.termsAr,
            },
          ],
        }),
      });
      setShowWizard(false);
      setSuccess('تم تسجيل المنشأة والفروع ومصفوفة الخصومات (مسودة محجوبة عن الجمهور لحين إتمام التعاقد)');
      await loadVendorData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleGenerateContract = async (vendorId: number) => {
    setError(null);
    try {
      const res = await apiRequest<any>(`/vendor/applications/${vendorId}/generate-contract`, {
        method: 'POST',
      });
      setSuccess('تم توليد العقد بصيغة PDF من القالب الرسمي (الخطوة 3)؛ يرجى تنزيله وطباعته وتوقيعه وختمه.');
      await loadVendorData();
      if (res.generatedPdfFileId) {
        await openPrivateFile(res.generatedPdfFileId).catch(() => {});
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleUploadSigned = async (vendorId: number) => {
    const file = signedFiles[vendorId];
    if (!file) {
      setError('يرجى اختيار ملف العقد الموقع والمختوم بصيغة PDF أو صورة');
      return;
    }
    setError(null);
    try {
      const fd = new FormData();
      fd.append('signedContract', file);
      const res = await apiRequest<any>(`/vendor/applications/${vendorId}/submit`, {
        method: 'POST',
        body: fd,
      });
      setSuccess(res.message);
      await loadVendorData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmitOfferChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeDialog) return;
    try {
      const res = await apiRequest<any>(`/vendor/offers/${changeDialog.offer.id}/change-request`, {
        method: 'POST',
        body: JSON.stringify(changeForm),
      });
      setChangeDialog(null);
      setSuccess(res.message);
      await loadVendorData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerifyResult(null);
    try {
      const res = await apiRequest<any>('/vendor/verify-pass', {
        method: 'POST',
        body: JSON.stringify({
          qrToken: verifyToken.trim(),
          branchId: Number(verifyBranchId),
        }),
      });
      setVerifyResult(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!user || user.role !== 'VENDOR') {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Building2 className="w-8 h-8 text-[#0F2744]" />
            <div>
              <h1 className="text-xl font-extrabold text-[#0F2744]">بوابة المتعاقدين والموردين</h1>
              <p className="text-xs text-slate-600">التسجيل، مصفوفة الخصومات، توليد العقود PDF، والتحقق من QR</p>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#F7EFE0]/70 border border-[#C59B27]/40 text-xs text-slate-800 space-y-1">
            <p>مورد معتمد تجريبي: <strong>vendor.damanhour@demo.syndicate.eg</strong> / <strong>Demo@2026!</strong></p>
            <p>مورد قيد المراجعة: <strong>vendor.pending@demo.syndicate.eg</strong> / <strong>Demo@2026!</strong></p>
          </div>
          {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <Button type="submit" className="w-full">دخول لبوابة الموردين</Button>
          </form>
        </Card>
      </div>
    );
  }

  if (loading) return <LoadingState />;

  const liveBranches = applications.filter((a) => a.lifecycle_status === 'LIVE').flatMap((a) => a.branches);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F2744]">بوابة الموردين — إدارة التعاقدات والتحقق من QR</h1>
          <p className="text-sm text-slate-600">دورة التعاقد المكونة من 5 مراحل (محجوبة عن الجمهور لحين الاعتماد الرسمي)</p>
        </div>
        <Button variant="gold" onClick={() => setShowWizard(!showWizard)}>
          {showWizard ? 'إغلاق نموذج التسجيل' : '+ تسجيل منشأة / طلب تعاقد جديد'}
        </Button>
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

      {showWizard && (
        <Card className="p-6 space-y-4 border-2 border-[#C59B27]/50">
          <h2 className="font-bold text-lg text-[#0F2744]">الخطوة 1 و2: بيانات المنشأة والفروع ومصفوفة الخصومات</h2>
          <form onSubmit={handleCreateApplication} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <input required placeholder="الاسم القانوني للمنشأة" value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="الاسم التجاري" value={form.tradeName} onChange={(e) => setForm({ ...form, tradeName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value as 'MEDICAL' | 'COMMERCIAL' })} className="border border-slate-300 rounded-lg px-3 py-2">
              <option value="MEDICAL">قطاع طبي</option>
              <option value="COMMERCIAL">قطاع تجاري</option>
            </select>
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
              {categories.filter((c) => c.sector === form.sector).map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
            </select>
            <input required placeholder="رقم السجل التجاري" value={form.commercialRegisterNo} onChange={(e) => setForm({ ...form, commercialRegisterNo: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="رقم البطاقة الضريبية" value={form.taxCardNo} onChange={(e) => setForm({ ...form, taxCardNo: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="اسم مسؤول التواصل" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="هاتف التواصل" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required type="email" placeholder="بريد المنشأة" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="اسم الفرع" value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <select value={form.branchGovId} onChange={(e) => setForm({ ...form, branchGovId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
              {governorates.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
            </select>
            <select value={form.branchLocId} onChange={(e) => setForm({ ...form, branchLocId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
              {localities.map((l) => <option key={l.id} value={l.id}>{l.name_ar}</option>)}
            </select>
            <input required placeholder="عنوان الفرع التفصيلي" value={form.addressText} onChange={(e) => setForm({ ...form, addressText: e.target.value })} className="md:col-span-2 border border-slate-300 rounded-lg px-3 py-2" />
            <input required placeholder="اسم الخدمة / المنتج في مصفوفة الخصم" value={form.serviceName} onChange={(e) => setForm({ ...form, serviceName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <input required type="number" min={0} max={100} placeholder="نسبة الخصم %" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value) })} className="border border-slate-300 rounded-lg px-3 py-2" />
            <textarea required rows={2} placeholder="شروط الاستفادة" value={form.termsAr} onChange={(e) => setForm({ ...form, termsAr: e.target.value })} className="md:col-span-2 border border-slate-300 rounded-lg p-3" />
            <div className="md:col-span-2">
              <Button type="submit">حفظ البيانات والانتقال لتوليد العقد</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Branch QR Verifier */}
      <Card className="p-5 space-y-4 border-t-4 border-t-[#0F2744]">
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-[#C59B27]" />
          <h2 className="font-bold text-lg text-[#0F2744]">التحقق من بطاقة العضو ورمز QR في الفرع</h2>
        </div>
        {liveBranches.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد فروع منشورة ومعتمدة مفعلة للتحقق من QR حتى الآن.</p>
        ) : (
          <form onSubmit={handleVerifyQr} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <select
              value={verifyBranchId}
              onChange={(e) => setVerifyBranchId(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2"
            >
              {liveBranches.map((b) => (
                <option key={b.id} value={b.id}>{b.branch_name} ({b.locality_name})</option>
              ))}
            </select>
            <input
              required
              placeholder="ألصق رمز التحقق SYNQR1..."
              value={verifyToken}
              onChange={(e) => setVerifyToken(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 font-mono text-xs"
            />
            <Button type="submit">
              <ShieldCheck className="w-4 h-4" />
              <span>تحقق من الاستحقاق على الخادم</span>
            </Button>
          </form>
        )}
        {verifyResult && (
          <div className={`p-4 rounded-xl border text-sm ${verifyResult.valid ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
            <p className="font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{verifyResult.message} ({verifyResult.result})</span>
            </p>
            {verifyResult.holderVerification && (
              <div className="mt-2 text-xs space-y-1">
                <p>حامل البطاقة: <strong>{verifyResult.holderVerification.holderName}</strong> ({verifyResult.holderVerification.relationship})</p>
                <p>كود البطاقة: {verifyResult.holderVerification.passCode} • رقم القيد: {verifyResult.holderVerification.syndicateNumber}</p>
                {verifyResult.offer && (
                  <p>العرض المشمول: {verifyResult.offer.service_name} — خصم <strong>{verifyResult.offer.discount_percent}%</strong></p>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Applications & Contract Lifecycle */}
      <div className="space-y-4">
        {applications.map((app) => {
          const latestContract = app.contracts?.[0];
          const status = app.lifecycle_status as VendorLifecycleStatus;
          return (
            <Card key={app.id} className="p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-lg text-[#0F2744]">{app.trade_name}</h3>
                    <StatusBadge status={status} label={LIFECYCLE_LABELS_AR[status]} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    كود المورد: {app.vendor_code} • {app.category_name} • النشر للجمهور: {app.is_published ? 'منشور' : 'محجوب عن الجمهور'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(status === 'DATA_COMPLETION' || status === 'NEEDS_CORRECTION') && (
                    <Button size="sm" onClick={() => handleGenerateContract(app.id)}>
                      <FileText className="w-4 h-4" />
                      <span>توليد العقد PDF (الخطوة 3)</span>
                    </Button>
                  )}
                  {latestContract?.generated_pdf_file_id && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openPrivateFile(latestContract.generated_pdf_file_id).catch((e) => setError(e.message))}
                    >
                      <FileDown className="w-4 h-4" />
                      <span>تنزيل العقد المولد</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Step 4 Upload Signed Contract */}
              {(status === 'AWAITING_SIGNATURE' || status === 'NEEDS_CORRECTION') && (
                <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-indigo-950">
                    <p className="font-bold">الخطوة 4: رفع العقد بعد الطباعة والتوقيع والختم</p>
                    <p>لن يظهر المورد للجمهور إلا بعد مراجعة واعتماد مسؤول التعاقدات.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) => setSignedFiles({ ...signedFiles, [app.id]: e.target.files?.[0] ?? null })}
                      className="text-xs bg-white border border-indigo-200 rounded-lg p-1.5"
                    />
                    <Button size="sm" onClick={() => handleUploadSigned(app.id)}>
                      <Upload className="w-4 h-4" />
                      <span>إرسال للمراجعة</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* Offers & Separate Change Requests */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700">مصفوفة العروض والخصومات</h4>
                {app.offers.map((o: any) => (
                  <div key={o.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{o.service_name}</span>
                      <span className="mx-2 font-extrabold text-emerald-700">{o.discount_percent}%</span>
                      <StatusBadge status={o.status} />
                    </div>
                    {o.status === 'LIVE' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setChangeDialog({ offer: o });
                          setChangeForm({
                            proposedServiceName: o.service_name,
                            proposedDiscountPercent: o.discount_percent,
                            proposedTermsAr: o.terms_ar,
                          });
                        }}
                      >
                        طلب تعديل العرض (يخضع للمراجعة)
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {app.decisions?.length > 0 && (
                <div className="p-3 rounded-lg bg-slate-100 text-xs space-y-1">
                  <p className="font-bold text-slate-800">سجل قرارات المراجعة:</p>
                  {app.decisions.map((d: any) => (
                    <p key={d.id}>• [{d.decision}] بواسطة {d.reviewer_name}: {d.reason_text}</p>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={Boolean(changeDialog)} title="تقديم طلب تعديل عرض منشور (BR-06 / BR-11)" onClose={() => setChangeDialog(null)}>
        <form onSubmit={handleSubmitOfferChange} className="space-y-3 text-sm">
          <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
            يبقى العرض المنشور حالياً كما هو حتى يوافق مسؤول التعاقدات على التعديل المقترح.
          </p>
          <input
            required
            value={changeForm.proposedServiceName}
            onChange={(e) => setChangeForm({ ...changeForm, proposedServiceName: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <input
            required
            type="number"
            min={0}
            max={100}
            value={changeForm.proposedDiscountPercent}
            onChange={(e) => setChangeForm({ ...changeForm, proposedDiscountPercent: Number(e.target.value) })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <textarea
            required
            rows={3}
            value={changeForm.proposedTermsAr}
            onChange={(e) => setChangeForm({ ...changeForm, proposedTermsAr: e.target.value })}
            className="w-full border border-slate-300 rounded-lg p-3"
          />
          <Button type="submit">إرسال طلب التعديل للمراجعة</Button>
        </form>
      </Dialog>
    </div>
  );
}
