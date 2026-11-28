import React from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  FileSpreadsheet,
  GraduationCap,
  HeartPulse,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import {
  BeheiraLogo,
  Button,
  Card,
  CommitteeLogo,
  StatusBadge,
  WhatsAppButton,
} from '../components/DesignSystem';

export interface HomeData {
  governorateName: string;
  localityName: string | null;
  supportWhatsapp: string;
  vendors: Array<any>;
  news: Array<any>;
  events: Array<any>;
  committees: Array<any>;
  careers: Array<any>;
  education: Array<any>;
  library: Array<any>;
}

export function HomePortal({
  data,
  searchQuery,
  onSearchChange,
  onNavigate,
}: {
  data: HomeData;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (tab: string) => void;
}) {
  const medicalVendors = data.vendors.filter((v) => v.sector === 'MEDICAL').slice(0, 3);
  const commercialVendors = data.vendors.filter((v) => v.sector === 'COMMERCIAL').slice(0, 3);

  const shortcuts = [
    { id: 'discounts', title: 'الخدمات الطبية', desc: 'مستشفيات، معامل، أشعة، صيدليات', icon: HeartPulse, color: 'text-emerald-700 bg-emerald-50' },
    { id: 'discounts', title: 'الخصومات التجارية', desc: 'إلكترونيات، سيارات، تشطيبات', icon: Tag, color: 'text-amber-700 bg-amber-50' },
    { id: 'identity', title: 'البطاقة الرقمية وQR', desc: 'الهوية وملف الأسرة المعتمد', icon: ShieldCheck, color: 'text-[#0F2744] bg-blue-50' },
    { id: 'committees', title: 'اللجان والأخبار', desc: 'اللجان الـ8 والأجندة والقرارات', icon: Users, color: 'text-indigo-700 bg-indigo-50' },
    { id: 'education', title: 'المنصة التعليمية', desc: 'مراجعات الأبناء ومهارات المستقبل', icon: GraduationCap, color: 'text-cyan-700 bg-cyan-50' },
    { id: 'library', title: 'المكتبة الهندسية', desc: 'الكودات والأرشيف واسأل خبيراً', icon: BookOpen, color: 'text-teal-700 bg-teal-50' },
    { id: 'careers', title: 'التوظيف والمنح', desc: 'وظائف، تدريب، سير ذاتية، تمويل', icon: Briefcase, color: 'text-purple-700 bg-purple-50' },
    { id: 'tenders', title: 'المناقصات وB2B', desc: 'عروض الأسعار ومقاولو الباطن', icon: FileSpreadsheet, color: 'text-slate-700 bg-slate-100' },
  ];

  return (
    <div className="space-y-8">
      {/* Institutional Hero */}
      <section className="rounded-2xl bg-gradient-to-bl from-[#0B1E36] via-[#0F2744] to-[#1E3A5F] text-white p-6 md:p-10 shadow-lg border border-[#C59B27]/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#C59B27]/40 text-xs text-[#F7EFE0]">
              <MapPin className="w-3.5 h-3.5 text-[#E5C158]" />
              <span>
                نقطة الارتكاز الجغرافية: {data.governorateName}
                {data.localityName ? ` — ${data.localityName}` : ' (جميع المراكز الـ16)'}
              </span>
            </div>
            <h1 className="text-2xl md:text-4xl font-extrabold leading-tight">
              المنظومة الرقمية الموحدة لنقابة المهندسين المصرية
            </h1>
            <p className="text-slate-200 text-sm md:text-base leading-relaxed">
              بوابة خدمات شاملة وغير مالية بالكامل للمهندسين وأسرهم في جميع محافظات الجمهورية: الهوية الرقمية، دليل الخصومات الطبية والتجارية المعتمدة، اللجان، التعليم، المكتبة الهندسية، التوظيف، والمناقصات.
            </p>

            {/* Central Search Engine */}
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="ابحث عن مورد، مركز أشعة، خصم في دمنهور، ندوة، منحة..."
                  className="w-full bg-white text-slate-900 rounded-xl pr-11 pl-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5C158]"
                />
              </div>
              <Button variant="gold" size="lg" onClick={() => onNavigate('discounts')}>
                استكشاف الخدمات
              </Button>
            </div>
          </div>

          <div className="flex flex-col items-center bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-sm shrink-0">
            <BeheiraLogo className="w-28 h-28" />
            <p className="text-xs font-semibold text-[#E5C158] mt-2">شعار نقابة المهندسين بالبحيرة</p>
            <p className="text-[11px] text-slate-300 mt-0.5">(هوية بصرية مقترحة — قاعدة بيانات مركزية)</p>
          </div>
        </div>
      </section>

      {/* Main Service Shortcuts */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-[#0F2744]">اختصارات الخدمات الرئيسية</h2>
          <span className="text-xs text-slate-500">منظومة غير مالية — خدمة أعضاء بشرية عبر واتساب</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {shortcuts.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.title}
                onClick={() => onNavigate(s.id)}
                className="bg-white rounded-xl border border-slate-200 p-4 text-right hover:border-[#C59B27] hover:shadow-md transition-all group"
              >
                <div className={`w-10 h-10 rounded-lg inline-flex items-center justify-center mb-3 ${s.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#0F2744]">{s.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{s.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Medical Services & Commercial Discounts Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-emerald-700" />
              <h2 className="font-bold text-lg text-[#0F2744]">أبرز الخدمات الطبية المعتمدة</h2>
            </div>
            <button onClick={() => onNavigate('discounts')} className="text-xs font-semibold text-[#0F2744] hover:underline">
              عرض الدليل الطبي ←
            </button>
          </div>
          <div className="space-y-3">
            {medicalVendors.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد جهات طبية مطابقة في النطاق المحدد.</p>
            ) : (
              medicalVendors.map((v) => (
                <div key={v.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{v.trade_name}</span>
                      <StatusBadge status="LIVE" label={`خصم حتى ${v.maxDiscount}%`} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {v.category_name} • {v.branches?.[0]?.locality_name}، {v.branches?.[0]?.governorate_name}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('discounts')}>
                    التفاصيل
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Tag className="w-5 h-5 text-[#C59B27]" />
              <h2 className="font-bold text-lg text-[#0F2744]">أبرز الخصومات التجارية</h2>
            </div>
            <button onClick={() => onNavigate('discounts')} className="text-xs font-semibold text-[#0F2744] hover:underline">
              عرض الكل ←
            </button>
          </div>
          <div className="space-y-3">
            {commercialVendors.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد جهات تجارية مطابقة في النطاق المحدد.</p>
            ) : (
              commercialVendors.map((v) => (
                <div key={v.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{v.trade_name}</span>
                      <StatusBadge status="APPROVED" label={`خصم ${v.maxDiscount}%`} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {v.category_name} • {v.branches?.[0]?.locality_name}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => onNavigate('discounts')}>
                    التفاصيل
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Committees Showcase with Bespoke Logos */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-[#0F2744]">اللجان النقابية وشعاراتها</h2>
          <button onClick={() => onNavigate('committees')} className="text-xs font-semibold text-[#0F2744] hover:underline">
            صفحات اللجان والأجندة ←
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {data.committees.map((c) => (
            <button
              key={c.id}
              onClick={() => onNavigate('committees')}
              className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col items-center text-center hover:border-[#C59B27] hover:shadow-md transition-all"
            >
              <CommitteeLogo logoKey={c.logo_key} className="w-16 h-16 mb-2" />
              <h3 className="font-bold text-xs sm:text-sm text-[#0F2744]">{c.name_ar}</h3>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{c.description_ar}</p>
            </button>
          ))}
        </div>
      </section>

      {/* News + Events + Secondary Portals Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg text-[#0F2744]">أحدث الأخبار وقرارات المجلس</h2>
            <button onClick={() => onNavigate('committees')} className="text-xs font-semibold text-[#0F2744] hover:underline">
              المركز الإعلامي ←
            </button>
          </div>
          <div className="space-y-3">
            {data.news.slice(0, 3).map((n) => (
              <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50">
                <div className="flex items-center gap-2 mb-1">
                  <StatusBadge status="PUBLISHED" label={n.item_type === 'BOARD_DECISION' ? 'قرار مجلس' : n.item_type === 'ACHIEVEMENT_REPORT' ? 'تقرير إنجازات' : 'خبر نقابي'} />
                  {n.committee_name && <span className="text-xs text-slate-500">{n.committee_name}</span>}
                </div>
                <h3 className="font-bold text-sm text-slate-900">{n.title_ar}</h3>
                <p className="text-xs text-slate-600 mt-1">{n.summary_ar}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#C59B27]" />
              <h2 className="font-bold text-lg text-[#0F2744]">الفعاليات القادمة</h2>
            </div>
          </div>
          <div className="space-y-3">
            {data.events.slice(0, 2).map((e) => (
              <div key={e.id} className="p-3 rounded-xl bg-[#F7EFE0]/50 border border-[#C59B27]/30">
                <p className="font-bold text-sm text-[#0F2744]">{e.title_ar}</p>
                <p className="text-xs text-slate-600 mt-1">{e.location_text}</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  الموعد: {String(e.starts_at).slice(0, 10)} • المقاعد المتاحة: {e.capacity !== null ? e.capacity - e.booked_count : 'مفتوح'}
                </p>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-200 space-y-2">
            <p className="text-xs font-bold text-slate-700">قنوات التواصل والدعم البشري:</p>
            <WhatsAppButton
              phone={data.supportWhatsapp}
              entityName={`خدمة أعضاء نقابة المهندسين — ${data.governorateName}`}
              serviceName="الاستفسار العام والخدمات النقابية"
              serviceCode="SUP-GENERAL"
              label="تواصل مباشر مع خدمة الأعضاء (واتساب)"
              className="w-full py-2.5"
            />
          </div>
        </Card>
      </div>

      {/* Education, Library & Careers Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <GraduationCap className="w-5 h-5 text-cyan-700" />
              <h3 className="font-bold text-[#0F2744]">المنصة التعليمية للأبناء</h3>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              ملخصات الأساسي والثانوي، أكاديمية البرمجة والروبوتات والذكاء الاصطناعي، ولوحة شرف المتفوقين.
            </p>
            <p className="text-xs font-semibold text-slate-800">{data.education.length} موارد تعليمية متاحة</p>
          </div>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => onNavigate('education')}>
            دخول المنصة التعليمية
          </Button>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="w-5 h-5 text-teal-700" />
              <h3 className="font-bold text-[#0F2744]">المكتبة الهندسية و«اسأل خبيراً»</h3>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              الكودات الهندسية، أرشيف المشروعات التنموية، والتواصل التطوعي مع الاستشاريين.
            </p>
            <p className="text-xs font-semibold text-slate-800">{data.library.length} مراجع مصنفة حسب الشعبة</p>
          </div>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => onNavigate('library')}>
            تصفح المكتبة الرقمية
          </Button>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-purple-700" />
              <h3 className="font-bold text-[#0F2744]">التوظيف والمنح والمناقصات</h3>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              فرص العمل والتدريب الصيفي وروابط المنح الخارجية الرسمية وفرص التعاون الهندسي B2B.
            </p>
            <p className="text-xs font-semibold text-slate-800">{data.careers.length} فرص منشورة حالياً</p>
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => onNavigate('careers')}>
              الوظائف والمنح
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => onNavigate('tenders')}>
              المناقصات
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
