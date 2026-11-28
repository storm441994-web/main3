import React, { useEffect, useState } from 'react';
import {
  Building2,
  LogOut,
  MapPin,
  Menu,
  Shield,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest, clearSession, getStoredUser, type SessionUser } from './api/client';
import { BeheiraLogo, Button } from './components/DesignSystem';
import { HomePortal } from './pages/HomePortal';
import { ServicesDirectory } from './pages/ServicesDirectory';
import { IdentityFamilyPage } from './pages/IdentityFamilyPage';
import { ModulesHub } from './pages/ModulesHub';
import { VendorPortal } from './pages/VendorPortal';
import { AdminDashboard } from './pages/AdminDashboard';

type AppTab =
  | 'home'
  | 'discounts'
  | 'identity'
  | 'committees'
  | 'education'
  | 'library'
  | 'careers'
  | 'tenders'
  | 'social'
  | 'vendor'
  | 'admin';

export function App() {
  const [tab, setTab] = useState<AppTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(() => getStoredUser());

  const [governorates, setGovernorates] = useState<Array<any>>([]);
  const [localities, setLocalities] = useState<Array<any>>([]);
  const [govId, setGovId] = useState<number>(() => {
    const saved = localStorage.getItem('syndicate_selected_gov');
    return saved ? Number(saved) : 1; // BR-09: Beheira default anchor
  });
  const [localityId, setLocalityId] = useState<number | null>(() => {
    const saved = localStorage.getItem('syndicate_selected_loc');
    return saved ? Number(saved) : null;
  });

  const [homeSearch, setHomeSearch] = useState('');
  const [homeData, setHomeData] = useState<any>({
    vendors: [],
    news: [],
    events: [],
    committees: [],
    careers: [],
    education: [],
    library: [],
  });

  useEffect(() => {
    apiRequest<{ governorates: Array<any> }>('/geography/governorates')
      .then((res) => {
        setGovernorates(res.governorates);
        const saved = localStorage.getItem('syndicate_selected_gov');
        if (!saved) {
          const anchor = res.governorates.find((g) => g.is_default_anchor === 1) ?? res.governorates[0];
          if (anchor) setGovId(anchor.id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    localStorage.setItem('syndicate_selected_gov', String(govId));
    apiRequest<{ localities: Array<any> }>(`/geography/localities?governorateId=${govId}`)
      .then((res) => setLocalities(res.localities))
      .catch(() => {});
  }, [govId]);

  useEffect(() => {
    if (localityId) localStorage.setItem('syndicate_selected_loc', String(localityId));
    else localStorage.removeItem('syndicate_selected_loc');
  }, [localityId]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ vendors: Array<any> }>(`/vendors?governorateId=${govId}`),
      apiRequest<{ news: Array<any> }>(`/news?governorateId=${govId}`),
      apiRequest<{ events: Array<any> }>(`/events?governorateId=${govId}`),
      apiRequest<{ committees: Array<any> }>('/committees'),
      apiRequest<{ opportunities: Array<any> }>(`/careers?governorateId=${govId}`),
      apiRequest<{ resources: Array<any> }>('/education'),
      apiRequest<{ resources: Array<any> }>('/library'),
    ])
      .then(([v, n, e, c, car, edu, lib]) => {
        setHomeData({
          vendors: v.vendors,
          news: n.news,
          events: e.events,
          committees: c.committees,
          careers: car.opportunities,
          education: edu.resources,
          library: lib.resources,
        });
      })
      .catch(() => {});
  }, [govId]);

  const currentGov = governorates.find((g) => g.id === govId);
  const currentLoc = localities.find((l) => l.id === localityId);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'discounts', label: 'الطبي والخصومات' },
    { id: 'identity', label: 'بطاقتي وأسرتي' },
    { id: 'committees', label: 'اللجان والأخبار' },
    { id: 'education', label: 'التعليم' },
    { id: 'library', label: 'المكتبة والخبراء' },
    { id: 'careers', label: 'التوظيف والمنح' },
    { id: 'tenders', label: 'المناقصات B2B' },
    { id: 'social', label: 'الاجتماعي والتطوع' },
  ];

  const handleLogout = () => {
    clearSession();
    setUser(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      {/* Top Institutional Utility Bar */}
      <div className="bg-[#0B1E36] text-slate-200 text-xs py-2 px-4 border-b border-[#C59B27]/30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#E5C158]" />
            <span className="font-semibold text-[#F7EFE0]">النطاق الجغرافي للتصفح:</span>
            <select
              aria-label="اختيار المحافظة"
              value={govId}
              onChange={(e) => {
                setGovId(Number(e.target.value));
                setLocalityId(null);
              }}
              className="bg-[#1E3A5F] text-white border border-white/20 rounded px-2 py-0.5 text-xs"
            >
              {governorates.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name_ar} {g.is_default_anchor ? '(الافتراضي)' : ''}
                </option>
              ))}
            </select>
            <select
              aria-label="اختيار المركز أو المدينة"
              value={localityId ?? ''}
              onChange={(e) => setLocalityId(e.target.value ? Number(e.target.value) : null)}
              className="bg-[#1E3A5F] text-white border border-white/20 rounded px-2 py-0.5 text-xs"
            >
              <option value="">كل المراكز والمدن</option>
              {localities.map((l) => (
                <option key={l.id} value={l.id}>{l.name_ar}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTab('vendor')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded ${tab === 'vendor' ? 'bg-[#C59B27] text-white' : 'bg-white/10 hover:bg-white/20'}`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>بوابة الموردين</span>
            </button>
            <button
              onClick={() => setTab('admin')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded ${tab === 'admin' ? 'bg-[#C59B27] text-white' : 'bg-white/10 hover:bg-white/20'}`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>لوحة الإدارة والدعم</span>
            </button>
            <a
              href="http://localhost:5174"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>تطبيق الهاتف</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button onClick={() => setTab('home')} className="flex items-center gap-3 text-right">
            <BeheiraLogo className="w-12 h-12" />
            <div>
              <p className="font-extrabold text-sm sm:text-base text-[#0F2744]">نقابة المهندسين المصرية</p>
              <p className="text-[11px] font-semibold text-[#9A7414]">النقابة الفرعية بالبحيرة والمنظومة القومية</p>
            </div>
          </button>

          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  tab === item.id
                    ? 'bg-[#0F2744] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#0F2744] bg-slate-100 px-2.5 py-1.5 rounded-lg">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{user.fullName}</span>
                </span>
                <Button size="sm" variant="secondary" onClick={handleLogout}>
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">خروج</span>
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={() => setTab('identity')}>تسجيل الدخول</Button>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="القائمة"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold text-right ${
                  tab === item.id ? 'bg-[#0F2744] text-white' : 'bg-slate-50 text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {tab === 'home' && (
          <HomePortal
            data={{
              governorateName: currentGov?.name_ar ?? 'البحيرة',
              localityName: currentLoc?.name_ar ?? null,
              supportWhatsapp: currentGov?.whatsapp_support_number ?? '01090001001',
              ...homeData,
            }}
            searchQuery={homeSearch}
            onSearchChange={setHomeSearch}
            onNavigate={(nextTab) => setTab(nextTab as AppTab)}
          />
        )}

        {tab === 'discounts' && (
          <ServicesDirectory
            user={user}
            governorateId={govId}
            localityId={localityId}
            governorates={governorates}
            localities={localities}
            initialQuery={homeSearch}
            onNeedAuth={() => setTab('identity')}
          />
        )}

        {tab === 'identity' && (
          <IdentityFamilyPage
            user={user}
            governorates={governorates}
            onLoginSuccess={(u) => setUser(u)}
          />
        )}

        {(['committees', 'education', 'library', 'careers', 'tenders', 'social'] as const).includes(tab as any) && (
          <ModulesHub
            activeTab={tab as any}
            user={user}
            governorateId={govId}
            supportWhatsapp={currentGov?.whatsapp_support_number ?? '01090001001'}
            onNeedAuth={() => setTab('identity')}
          />
        )}

        {tab === 'vendor' && (
          <VendorPortal
            user={user}
            governorates={governorates}
            onLoginSuccess={(u) => setUser(u)}
          />
        )}

        {tab === 'admin' && (
          <AdminDashboard
            user={user}
            governorates={governorates}
            onLoginSuccess={(u) => setUser(u)}
          />
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="bg-[#0B1E36] text-slate-300 text-xs py-6 px-4 border-t border-[#C59B27]/30 mt-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BeheiraLogo className="w-10 h-10" />
            <div>
              <p className="font-bold text-white">المنظومة الرقمية لنقابة المهندسين — فرع البحيرة والجمهورية</p>
              <p className="text-[11px] text-slate-400">
                منصة خدمات نقابية غير مالية بالكامل • لا توجد مدفوعات إلكترونية أو محافظ أو روبوتات محادثة آلية • بيانات تجريبية آمنة
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            قواعد البيانات الموحدة • التحقق الخادمي الصارم • دعم 27 محافظة و16 مركزاً بالبحيرة
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
