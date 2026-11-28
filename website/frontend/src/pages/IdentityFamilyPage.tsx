import React, { useEffect, useState } from 'react';
import { Eye, FileCheck, QrCode, Shield, UserPlus, Users } from 'lucide-react';
import { apiRequest, openPrivateFile, saveSession, type SessionUser } from '../api/client';
import {
  BeheiraLogo,
  Button,
  Card,
  ErrorBanner,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '../components/DesignSystem';

export function IdentityFamilyPage({
  user,
  governorates,
  onLoginSuccess,
}: {
  user: SessionUser | null;
  governorates: Array<any>;
  onLoginSuccess: (u: SessionUser) => void;
}) {
  const [authMode, setAuthMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('engineer@demo.syndicate.eg');
  const [password, setPassword] = useState('Demo@2026!');
  const [divisions, setDivisions] = useState<Array<any>>([]);
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    syndicateNumber: '',
    nationalId: '',
    divisionId: '1',
    governorateId: String(governorates[0]?.id ?? 1),
    addressText: '',
  });

  const [profile, setProfile] = useState<any>(null);
  const [family, setFamily] = useState<Array<any>>([]);
  const [passes, setPasses] = useState<Array<any>>([]);
  const [activeQr, setActiveQr] = useState<{ passId: number; qrSvg: string; qrToken: string; ttlSeconds: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [famName, setFamName] = useState('');
  const [famRel, setFamRel] = useState<'SPOUSE' | 'CHILD' | 'PARENT'>('CHILD');
  const [famBirth, setFamBirth] = useState('');
  const [famFile, setFamFile] = useState<File | null>(null);

  useEffect(() => {
    apiRequest<{ divisions: Array<any> }>('/auth/divisions')
      .then((d) => setDivisions(d.divisions))
      .catch(() => {});
  }, []);

  const loadMemberData = async () => {
    if (!user || user.role !== 'MEMBER') return;
    setLoading(true);
    try {
      const [meRes, famRes, passRes] = await Promise.all([
        apiRequest<any>('/auth/me'),
        apiRequest<{ familyMembers: Array<any> }>('/family'),
        apiRequest<{ passes: Array<any> }>('/passes'),
      ]);
      setProfile(meRes);
      setFamily(famRes.familyMembers);
      setPasses(passRes.passes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMemberData();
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<any>('/auth/register-member', {
        method: 'POST',
        body: JSON.stringify({
          ...regForm,
          divisionId: Number(regForm.divisionId),
          governorateId: Number(regForm.governorateId),
        }),
      });
      setSuccess(res.message);
      const loginRes = await apiRequest<{ token: string; user: SessionUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: regForm.email, password: regForm.password }),
      });
      saveSession(loginRes.token, loginRes.user);
      onLoginSuccess(loginRes.user);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!famFile) {
      setError('يرجى إرفاق مستند إثبات القرابة (PDF أو PNG أو JPG)');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('fullName', famName);
      fd.append('relationship', famRel);
      if (famBirth) fd.append('birthDate', famBirth);
      fd.append('document', famFile);
      const res = await apiRequest<any>('/family/verification-requests', {
        method: 'POST',
        body: fd,
      });
      setSuccess(res.message);
      setFamName('');
      setFamBirth('');
      setFamFile(null);
      await loadMemberData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const activatePass = async (passId: number) => {
    setError(null);
    try {
      const res = await apiRequest<any>('/passes/activate', {
        method: 'POST',
        body: JSON.stringify({ passId }),
      });
      setActiveQr({ passId, qrSvg: res.qrSvg, qrToken: res.qrToken, ttlSeconds: res.ttlSeconds });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!user || user.role !== 'MEMBER') {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <BeheiraLogo className="w-14 h-14" />
            <div>
              <h1 className="text-xl font-extrabold text-[#0F2744]">بوابة الهوية الرقمية وملف الأسرة</h1>
              <p className="text-xs text-slate-600">
                سجل دخولك كمهندس أو أنشئ حساباً جديداً مربوطاً برقم القيد النقابي
              </p>
            </div>
          </div>

          <div className="flex gap-2 mb-5">
            <Button
              variant={authMode === 'LOGIN' ? 'primary' : 'secondary'}
              onClick={() => setAuthMode('LOGIN')}
              className="flex-1"
            >
              تسجيل الدخول
            </Button>
            <Button
              variant={authMode === 'REGISTER' ? 'primary' : 'secondary'}
              onClick={() => setAuthMode('REGISTER')}
              className="flex-1"
            >
              تسجيل مهندس جديد
            </Button>
          </div>

          {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
          {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

          {authMode === 'LOGIN' ? (
            <form onSubmit={handleLogin} className="space-y-3 mt-4 text-sm">
              <div className="p-3 rounded-lg bg-[#F7EFE0]/70 border border-[#C59B27]/40 text-xs text-slate-800">
                حساب مهندس تجريبي جاهز: <strong>engineer@demo.syndicate.eg</strong> / كلمة المرور: <strong>Demo@2026!</strong>
              </div>
              <div>
                <label className="block font-semibold mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">كلمة المرور</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <Button type="submit" className="w-full">دخول لحساب المهندس</Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3 mt-4 text-sm">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                لاختبار المطابقة الفورية مع السجل التجريبي: استخدم رقم القيد <strong>DEMO-BH-20901</strong> والرقم القومي <strong>29605051800456</strong>. أي رقم غير مسجل سيُنشأ بحالة «بانتظار التحقق النقابي».
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="الاسم الكامل" value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required type="email" placeholder="البريد الإلكتروني" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required placeholder="رقم الهاتف" value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required type="password" placeholder="كلمة المرور (8 أحرف+)" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required placeholder="رقم القيد النقابي" value={regForm.syndicateNumber} onChange={(e) => setRegForm({ ...regForm, syndicateNumber: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required placeholder="الرقم القومي (14 رقماً)" value={regForm.nationalId} onChange={(e) => setRegForm({ ...regForm, nationalId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <select value={regForm.divisionId} onChange={(e) => setRegForm({ ...regForm, divisionId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  {divisions.map((d) => <option key={d.id} value={d.id}>{d.name_ar}</option>)}
                </select>
                <select value={regForm.governorateId} onChange={(e) => setRegForm({ ...regForm, governorateId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  {governorates.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
                </select>
              </div>
              <input required placeholder="العنوان التفصيلي" value={regForm.addressText} onChange={(e) => setRegForm({ ...regForm, addressText: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <Button type="submit" className="w-full">تسجيل والتحقق من العضوية</Button>
            </form>
          )}
        </Card>
      </div>
    );
  }

  if (loading) return <LoadingState />;

  const mp = profile?.memberProfile;

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

      {/* Engineer Identity Card */}
      {mp && (
        <Card className="p-6 bg-gradient-to-bl from-[#0B1E36] to-[#1E3A5F] text-white border-[#C59B27]/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <BeheiraLogo className="w-16 h-16" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold">{profile.user.full_name}</h2>
                  <StatusBadge status={mp.membership_status} />
                </div>
                <p className="text-xs text-[#E5C158] mt-1">
                  رقم القيد: {mp.syndicate_number} • الشعبة: {mp.division_name} • المحافظة: {mp.governorate_name}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  الرقم القومي (محمي): <span dir="ltr">{mp.national_id_masked}</span> • {mp.address_text}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs bg-white/10 px-3 py-2 rounded-lg">
              <Shield className="w-4 h-4 text-[#E5C158]" />
              <span>الرقم القومي محجوب ولا يدرج في QR</span>
            </div>
          </div>
        </Card>
      )}

      {/* Independent Digital Passes & QR Generator (FR-ID-03) */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0F2744] flex items-center gap-2">
          <QrCode className="w-5 h-5 text-[#C59B27]" />
          <span>البطاقات الرقمية المستقلة للمهندس وأفراد الأسرة المعتمدين</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {passes.map((p) => (
            <Card key={p.id} className="p-4 border-t-4 border-t-[#C59B27] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  {p.holder_type === 'MEMBER' ? 'بطاقة المهندس' : `بطاقة فرد أسرة (${p.relationship === 'SPOUSE' ? 'الزوج/الزوجة' : p.relationship === 'CHILD' ? 'ابن/ابنة' : 'الوالد/الوالدة'})`}
                </span>
                <StatusBadge status={p.status} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#0F2744]">{p.holder_name}</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{p.pass_code}</p>
              </div>
              <Button size="sm" className="w-full" onClick={() => activatePass(p.id)}>
                <QrCode className="w-4 h-4" />
                <span>إصدار رمز QR قصير الأجل</span>
              </Button>
              {activeQr && activeQr.passId === p.id && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col items-center gap-2 text-center">
                  <div className="bg-white p-2 rounded-lg" dangerouslySetInnerHTML={{ __html: activeQr.qrSvg }} />
                  <p className="text-[11px] font-bold text-emerald-900">صالح لمدة {activeQr.ttlSeconds} ثانية</p>
                  <code className="text-[10px] bg-white px-2 py-1 rounded border break-all max-w-full">{activeQr.qrToken}</code>
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* Family Members & Add Verification Request */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <h2 className="font-bold text-lg text-[#0F2744] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#0F2744]" />
            <span>سجل أفراد الأسرة وحالة الاعتماد</span>
          </h2>
          {family.length === 0 ? (
            <p className="text-sm text-slate-500">لم تتم إضافة أفراد أسرة بعد.</p>
          ) : (
            <div className="space-y-3">
              {family.map((f) => (
                <div key={f.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{f.full_name}</span>
                      <StatusBadge status={f.eligibility_status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      القرابة: {f.relationship === 'SPOUSE' ? 'الزوج/الزوجة' : f.relationship === 'CHILD' ? 'ابن/ابنة' : 'الوالد/الوالدة'}
                      {f.pass_code && ` • كود البطاقة: ${f.pass_code}`}
                    </p>
                    {f.decision_reason && (
                      <p className="text-xs text-slate-500 mt-1">ملاحظة المراجع: {f.decision_reason}</p>
                    )}
                  </div>
                  {f.document_file_id && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openPrivateFile(f.document_file_id).catch((e) => setError(e.message))}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>عرض المستند</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="font-bold text-base text-[#0F2744] flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#C59B27]" />
            <span>إضافة فرد أسرة وطلب اعتماد</span>
          </h3>
          <form onSubmit={handleAddFamily} className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم الكامل</label>
              <input
                required
                value={famName}
                onChange={(e) => setFamName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">صلة القرابة</label>
              <select
                value={famRel}
                onChange={(e) => setFamRel(e.target.value as 'SPOUSE' | 'CHILD' | 'PARENT')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="SPOUSE">الزوج / الزوجة</option>
                <option value="CHILD">ابن / ابنة</option>
                <option value="PARENT">الوالد / الوالدة</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">تاريخ الميلاد (اختياري)</label>
              <input
                type="date"
                value={famBirth}
                onChange={(e) => setFamBirth(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">مستند إثبات القرابة (PDF / PNG / JPG)</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setFamFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-slate-50"
              />
            </div>
            <Button type="submit" className="w-full">
              <FileCheck className="w-4 h-4" />
              <span>رفع المستند وإرسال للاعتماد</span>
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
