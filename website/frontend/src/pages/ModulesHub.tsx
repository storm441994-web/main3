import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Users,
} from 'lucide-react';
import { apiRequest, type SessionUser } from '../api/client';
import {
  Button,
  Card,
  CommitteeLogo,
  Dialog,
  ErrorBanner,
  LoadingState,
  StatusBadge,
  SuccessBanner,
  WhatsAppButton,
} from '../components/DesignSystem';

export function ModulesHub({
  activeTab,
  user,
  governorateId,
  supportWhatsapp,
  onNeedAuth,
}: {
  activeTab: 'committees' | 'education' | 'library' | 'careers' | 'tenders' | 'social';
  user: SessionUser | null;
  governorateId: number;
  supportWhatsapp: string;
  onNeedAuth: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [committees, setCommittees] = useState<Array<any>>([]);
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<number | null>(null);
  const [news, setNews] = useState<Array<any>>([]);
  const [events, setEvents] = useState<Array<any>>([]);

  const [eduResources, setEduResources] = useState<Array<any>>([]);
  const [honorRoll, setHonorRoll] = useState<Array<any>>([]);

  const [libResources, setLibResources] = useState<Array<any>>([]);
  const [experts, setExperts] = useState<Array<any>>([]);
  const [askExpert, setAskExpert] = useState<any | null>(null);
  const [expertQuestion, setExpertQuestion] = useState({ subjectAr: '', questionAr: '' });

  const [opportunities, setOpportunities] = useState<Array<any>>([]);
  const [publicCvs, setPublicCvs] = useState<Array<any>>([]);
  const [cvForm, setCvForm] = useState({
    headlineAr: '',
    yearsExperience: 2,
    skillsCsv: '',
    summaryAr: '',
    isPublicToEmployers: false,
  });

  const [tenders, setTenders] = useState<Array<any>>([]);
  const [socialActivities, setSocialActivities] = useState<Array<any>>([]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'committees') {
        const [cRes, nRes, eRes] = await Promise.all([
          apiRequest<{ committees: Array<any> }>('/committees'),
          apiRequest<{ news: Array<any> }>(`/news?governorateId=${governorateId}`),
          apiRequest<{ events: Array<any> }>(`/events?governorateId=${governorateId}`),
        ]);
        setCommittees(cRes.committees);
        setNews(nRes.news);
        setEvents(eRes.events);
      } else if (activeTab === 'education') {
        const res = await apiRequest<{ resources: Array<any>; honorRoll: Array<any> }>('/education');
        setEduResources(res.resources);
        setHonorRoll(res.honorRoll);
      } else if (activeTab === 'library') {
        const res = await apiRequest<{ resources: Array<any>; experts: Array<any> }>('/library');
        setLibResources(res.resources);
        setExperts(res.experts);
      } else if (activeTab === 'careers') {
        const res = await apiRequest<{ opportunities: Array<any>; publicCvs: Array<any>; myCv: any }>(`/careers?governorateId=${governorateId}`);
        setOpportunities(res.opportunities);
        setPublicCvs(res.publicCvs);
        if (res.myCv) {
          setCvForm({
            headlineAr: res.myCv.headline_ar,
            yearsExperience: res.myCv.years_experience,
            skillsCsv: res.myCv.skills_csv,
            summaryAr: res.myCv.summary_ar,
            isPublicToEmployers: Boolean(res.myCv.is_public_to_employers),
          });
        }
      } else if (activeTab === 'tenders') {
        const res = await apiRequest<{ tenders: Array<any> }>(`/tenders?governorateId=${governorateId}`);
        setTenders(res.tenders);
      } else if (activeTab === 'social') {
        const res = await apiRequest<{ activities: Array<any> }>(`/social?governorateId=${governorateId}`);
        setSocialActivities(res.activities);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, governorateId, user]);

  const bookEvent = async (eventId: number) => {
    if (!user || user.role !== 'MEMBER') return onNeedAuth();
    try {
      const res = await apiRequest<{ message: string }>(`/events/${eventId}/book`, { method: 'POST' });
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const registerSocial = async (actId: number) => {
    if (!user || user.role !== 'MEMBER') return onNeedAuth();
    try {
      const res = await apiRequest<{ message: string }>(`/social/${actId}/register`, {
        method: 'POST',
        body: JSON.stringify({ companionsCount: 1 }),
      });
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submitExpertQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askExpert) return;
    try {
      const res = await apiRequest<{ message: string }>(`/experts/${askExpert.id}/inquire`, {
        method: 'POST',
        body: JSON.stringify(expertQuestion),
      });
      setAskExpert(null);
      setExpertQuestion({ subjectAr: '', questionAr: '' });
      setSuccess(res.message);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const saveCv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.role !== 'MEMBER') return onNeedAuth();
    try {
      await apiRequest('/cv-profile', { method: 'PUT', body: JSON.stringify(cvForm) });
      setSuccess('تم حفظ سيرتك الذاتية وإعدادات الخصوصية بنجاح');
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

      {activeTab === 'committees' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <Users className="w-6 h-6 text-[#C59B27]" />
              <span>اللجان النقابية والمركز الإعلامي والأجندة</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              صفحات مستقلة لكل لجنة بشعارها وتشكيلها وأخبارها وتقارير الإنجاز والندوات (حجز غير مالي)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {committees.map((c) => {
              const isSelected = selectedCommitteeId === c.id;
              return (
                <Card
                  key={c.id}
                  className={`p-4 cursor-pointer transition-all ${isSelected ? 'ring-2 ring-[#C59B27] bg-[#F7EFE0]/30' : 'hover:border-[#0F2744]'}`}
                >
                  <button
                    onClick={() => setSelectedCommitteeId(isSelected ? null : c.id)}
                    className="w-full text-right space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <CommitteeLogo logoKey={c.logo_key} className="w-14 h-14" />
                      <div>
                        <h3 className="font-bold text-sm text-[#0F2744]">{c.name_ar}</h3>
                        <span className="text-[11px] text-slate-500">{c.members.length} أعضاء مسجلون</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{c.description_ar}</p>
                    {c.members.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-700 space-y-0.5">
                        {c.members.map((m: any) => (
                          <p key={m.id}>• {m.full_name} — <span className="text-slate-500">{m.position_ar}</span></p>
                        ))}
                      </div>
                    )}
                  </button>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 space-y-3">
              <h2 className="font-bold text-lg text-[#0F2744]">أخبار النقابة وقرارات المجلس وتقارير الإنجازات</h2>
              {news
                .filter((n) => !selectedCommitteeId || n.committee_id === selectedCommitteeId)
                .map((n) => (
                  <div key={n.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge status="PUBLISHED" label={n.item_type} />
                      {n.committee_name && <span className="text-xs font-semibold text-[#0F2744]">{n.committee_name}</span>}
                    </div>
                    <h3 className="font-bold text-sm text-slate-900">{n.title_ar}</h3>
                    <p className="text-xs text-slate-600">{n.body_ar}</p>
                  </div>
                ))}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="font-bold text-lg text-[#0F2744] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#C59B27]" />
                <span>أجندة الفعاليات والندوات والزيارات الميدانية</span>
              </h2>
              {events
                .filter((e) => !selectedCommitteeId || e.committee_id === selectedCommitteeId)
                .map((e) => (
                  <div key={e.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm text-[#0F2744]">{e.title_ar}</h3>
                      <span className="text-xs font-mono text-slate-500">{e.service_code}</span>
                    </div>
                    <p className="text-xs text-slate-600">{e.description_ar}</p>
                    <p className="text-xs text-slate-500">
                      الموقع: {e.location_text} • التاريخ: {String(e.starts_at).slice(0, 16).replace('T', ' ')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={e.isBookedByMe}
                        onClick={() => bookEvent(e.id)}
                      >
                        {e.isBookedByMe ? 'تم تأكيد الحجز' : `حجز مقعد مجاني (${e.booked_count}/${e.capacity ?? '∞'})`}
                      </Button>
                      <WhatsAppButton
                        phone={supportWhatsapp}
                        entityName={e.committee_name ?? 'اللجنة النقابية'}
                        serviceName={e.title_ar}
                        serviceCode={e.service_code}
                      />
                    </div>
                  </div>
                ))}
            </Card>
          </div>
        </>
      )}

      {activeTab === 'education' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-cyan-700" />
              <span>المنصة التعليمية لأبناء المهندسين ولوحة الشرف</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              ملخصات الأساسي والثانوي، أكاديمية مهارات المستقبل (البرمجة، الروبوتات، الذكاء الاصطناعي)، الإرشاد الأكاديمي — مع مراعاة موافقة النشر للقاصرين وحقوق النشر
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {eduResources.map((r) => (
              <Card key={r.id} className="p-5 space-y-2">
                <StatusBadge status="PUBLISHED" label={r.track === 'FUTURE_SKILLS' ? 'مهارات المستقبل' : r.track === 'ACADEMIC_GUIDANCE' ? 'إرشاد أكاديمي' : 'مناهج ومراجعات'} />
                <h3 className="font-bold text-base text-[#0F2744]">{r.title_ar}</h3>
                <p className="text-xs font-semibold text-slate-700">{r.grade_level} • {r.subject_ar}</p>
                <p className="text-xs text-slate-600">{r.summary_ar}</p>
                <p className="text-[11px] text-emerald-700">حالة الحقوق: {r.license_status}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-lg text-[#0F2744] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#C59B27]" />
              <span>لوحة شرف المتفوقين والمهندسين المتميزين</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {honorRoll.map((h) => (
                <div key={h.id} className="p-4 rounded-xl bg-[#F7EFE0]/50 border border-[#C59B27]/40">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#0F2744]">{h.student_name}</h3>
                    <span className="text-xs font-bold text-[#9A7414]">{h.year}</span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{h.achievement_ar}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    ولي الأمر: {h.parent_engineer_name} • {h.governorate_name} • موافقة النشر موثقة
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {activeTab === 'library' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-teal-700" />
              <span>المكتبة الهندسية الرقمية وخدمة «اسأل خبيراً»</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              الكودات الهندسية المصنفة حسب الشعبة، أرشيف مشروعات المحافظة، ومكتبة الأسرة والثقافة العامة
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {libResources.map((l) => (
              <Card key={l.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <StatusBadge status="APPROVED" label={l.division_name ?? 'ثقافة عامة'} />
                  <span className="text-[11px] text-slate-500">{l.edition_version}</span>
                </div>
                <h3 className="font-bold text-sm text-[#0F2744]">{l.title_ar}</h3>
                <p className="text-xs text-slate-600">{l.summary_ar}</p>
                <p className="text-[11px] text-slate-500">المصدر: {l.author_or_source} • الترخيص: {l.license_status}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-lg text-[#0F2744] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#C59B27]" />
              <span>خدمة «اسأل خبيراً» — الاستشاريون المتطوعون</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {experts.map((ex) => (
                <div key={ex.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-[#0F2744]">{ex.full_name}</h3>
                    <p className="text-xs text-slate-600">{ex.division_name} • {ex.specialty_ar}</p>
                    <p className="text-[11px] text-slate-500">خبرة {ex.years_experience} عاماً — {ex.governorate_name}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => (user?.role === 'MEMBER' ? setAskExpert(ex) : onNeedAuth())}
                  >
                    إرسال استشارة
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          <Dialog open={Boolean(askExpert)} title={`توجيه استشارة فنية إلى: ${askExpert?.full_name ?? ''}`} onClose={() => setAskExpert(null)}>
            <form onSubmit={submitExpertQuestion} className="space-y-3 text-sm">
              <input
                required
                placeholder="عنوان الاستشارة الفنية"
                value={expertQuestion.subjectAr}
                onChange={(e) => setExpertQuestion({ ...expertQuestion, subjectAr: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <textarea
                required
                rows={4}
                placeholder="اكتب تفاصيل استفسارك الهندسي..."
                value={expertQuestion.questionAr}
                onChange={(e) => setExpertQuestion({ ...expertQuestion, questionAr: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-3"
              />
              <Button type="submit">إرسال للخبير المتطوع</Button>
            </form>
          </Dialog>
        </>
      )}

      {activeTab === 'careers' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <Briefcase className="w-6 h-6 text-purple-700" />
              <span>التوظيف، التدريب الصيفي، السير الذاتية والمنح</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              يقتصر دور المنصة في المنح والتمويل على العرض والإحالة للروابط الرسمية الخارجية دون أي معاملات مالية
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {opportunities.map((op) => (
              <Card key={op.id} className="p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <StatusBadge status="PUBLISHED" label={op.opportunity_type === 'GRANT_FUNDING' ? 'منحة / تمويل خارجي' : op.opportunity_type === 'SUMMER_TRAINING' ? 'تدريب صيفي' : 'فرصة عمل'} />
                    <span className="text-[11px] font-mono text-slate-500">{op.service_code}</span>
                  </div>
                  <h3 className="font-bold text-sm text-[#0F2744]">{op.title_ar}</h3>
                  <p className="text-xs font-semibold text-slate-700">{op.organization_name} • {op.governorate_name}</p>
                  <p className="text-xs text-slate-600">{op.requirements_ar}</p>
                  <p className="text-[11px] text-red-700 font-semibold">آخر موعد: {op.deadline_date}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={op.external_apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F2744] text-white hover:bg-[#1E3A5F]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>رابط التقديم الرسمي</span>
                  </a>
                  <WhatsAppButton
                    phone={supportWhatsapp}
                    entityName={op.organization_name}
                    serviceName={op.title_ar}
                    serviceCode={op.service_code}
                  />
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 space-y-3">
              <h2 className="font-bold text-lg text-[#0F2744]">ركن السير الذاتية المعتمدة (بموافقة النشر)</h2>
              {publicCvs.map((cv) => (
                <div key={cv.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#0F2744]">{cv.full_name}</h3>
                    <span className="text-xs text-slate-500">{cv.years_experience} سنوات خبرة</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800">{cv.headline_ar}</p>
                  <p className="text-xs text-slate-600">{cv.summary_ar}</p>
                  <p className="text-[11px] text-teal-800">المهارات: {cv.skills_csv}</p>
                </div>
              ))}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="font-bold text-lg text-[#0F2744]">إدارة سيرتك الذاتية وضوابط الظهور (FR-JOB-07)</h2>
              <form onSubmit={saveCv} className="space-y-3 text-sm">
                <input
                  required
                  placeholder="المسمى الوظيفي / التخصص"
                  value={cvForm.headlineAr}
                  onChange={(e) => setCvForm({ ...cvForm, headlineAr: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="سنوات الخبرة"
                  value={cvForm.yearsExperience}
                  onChange={(e) => setCvForm({ ...cvForm, yearsExperience: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  required
                  placeholder="المهارات (مفصولة بفاصلة)"
                  value={cvForm.skillsCsv}
                  onChange={(e) => setCvForm({ ...cvForm, skillsCsv: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="ملخص الخبرات المهنية"
                  value={cvForm.summaryAr}
                  onChange={(e) => setCvForm({ ...cvForm, summaryAr: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-3"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={cvForm.isPublicToEmployers}
                    onChange={(e) => setCvForm({ ...cvForm, isPublicToEmployers: e.target.checked })}
                  />
                  <span>أوافق على إظهار سيرتي الذاتية في ركن السير الذاتية لجهات التوظيف</span>
                </label>
                <Button type="submit">حفظ السيرة الذاتية</Button>
              </form>
            </Card>
          </div>
        </>
      )}

      {activeTab === 'tenders' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <FileSpreadsheet className="w-6 h-6 text-[#0F2744]" />
              <span>بوابة المناقصات وطلبات عروض الأسعار والتعاون (B2B)</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              دليل فرص للمناقصات ومقاولي الباطن واستكمال فرق العمل وتوريد الخامات — بدون أي إجراءات شراء أو ترسية مالية داخلية
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tenders.map((t) => (
              <Card key={t.id} className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <StatusBadge status="PUBLISHED" label={t.post_type} />
                  <span className="text-xs font-mono text-slate-500">{t.service_code}</span>
                </div>
                <h3 className="font-bold text-base text-[#0F2744]">{t.title_ar}</h3>
                <p className="text-xs font-semibold text-slate-700">
                  الناشر: {t.publisher_name} • {t.governorate_name} {t.locality_name ? `(${t.locality_name})` : ''}
                </p>
                <p className="text-xs text-slate-600">{t.details_ar}</p>
                <p className="text-xs text-slate-500">التواصل الرسمي: {t.contact_channel} • الموعد النهائي: {t.deadline_date}</p>
                <WhatsAppButton
                  phone={supportWhatsapp}
                  entityName={t.publisher_name}
                  serviceName={t.title_ar}
                  serviceCode={t.service_code}
                />
              </Card>
            ))}
          </div>
        </>
      )}

      {activeTab === 'social' && (
        <>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F2744] flex items-center gap-2">
              <HeartHandshake className="w-6 h-6 text-emerald-700" />
              <span>الخدمات الأسرية والاجتماعية والقوافل التطوعية</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              الرحلات والمصايف، الأنشطة الرياضية وخصومات الأندية، والمشاركة التطوعية في القوافل الهندسية والبيئية
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {socialActivities.map((s) => (
              <Card key={s.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <StatusBadge status="PUBLISHED" label={s.activity_type === 'VOLUNTEER_CONVOY' ? 'قافلة تطوعية' : 'رحلة / نشاط اجتماعي'} />
                  <span className="text-xs font-mono text-slate-500">{s.service_code}</span>
                </div>
                <h3 className="font-bold text-base text-[#0F2744]">{s.title_ar}</h3>
                <p className="text-xs text-slate-600">{s.terms_ar}</p>
                <p className="text-xs text-slate-500">
                  المكان: {s.location_text} • الموعد: {String(s.starts_at).slice(0, 10)} • المسجلون: {s.registered_count}/{s.capacity ?? '∞'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={s.isRegisteredByMe}
                    onClick={() => registerSocial(s.id)}
                  >
                    {s.isRegisteredByMe ? 'تم التسجيل' : 'تسجيل مشاركة (غير مالي)'}
                  </Button>
                  <WhatsAppButton
                    phone={supportWhatsapp}
                    entityName="اللجنة الاجتماعية والخدمية"
                    serviceName={s.title_ar}
                    serviceCode={s.service_code}
                  />
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
