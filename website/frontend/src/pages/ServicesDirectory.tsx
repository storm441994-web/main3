import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  MapPin,
  Phone,
  PlusCircle,
  QrCode,
  Search,
} from 'lucide-react';
import { apiRequest, type SessionUser } from '../api/client';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatusBadge,
  SuccessBanner,
  WhatsAppButton,
} from '../components/DesignSystem';

export function ServicesDirectory({
  user,
  governorateId,
  localityId,
  governorates,
  localities,
  initialQuery = '',
  onNeedAuth,
}: {
  user: SessionUser | null;
  governorateId: number;
  localityId: number | null;
  governorates: Array<any>;
  localities: Array<any>;
  initialQuery?: string;
  onNeedAuth: () => void;
}) {
  const [sector, setSector] = useState<'ALL' | 'MEDICAL' | 'COMMERCIAL'>('ALL');
  const [categoryId, setCategoryId] = useState<string>('');
  const [q, setQ] = useState(initialQuery);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [categories, setCategories] = useState<Array<any>>([]);
  const [vendors, setVendors] = useState<Array<any>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedVendor, setSelectedVendor] = useState<any | null>(null);
  const [qrDialog, setQrDialog] = useState<{ offer: any; vendor: any; passes: Array<any>; qrResult: any | null } | null>(null);
  const [complaintDialog, setComplaintDialog] = useState<{ vendor: any; offer?: any } | null>(null);
  const [complaintDesc, setComplaintDesc] = useState('');
  const [suggestDialog, setSuggestDialog] = useState(false);
  const [suggestForm, setSuggestForm] = useState({
    vendorName: '',
    sector: 'MEDICAL',
    localityId: '',
    phone: '',
    addressText: '',
    notesAr: '',
  });

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    apiRequest<{ categories: Array<any> }>('/categories')
      .then((d) => setCategories(d.categories))
      .catch(() => {});
  }, []);

  const loadVendors = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (sector !== 'ALL') params.set('sector', sector);
      if (categoryId) params.set('categoryId', categoryId);
      if (governorateId) params.set('governorateId', String(governorateId));
      if (localityId) params.set('localityId', String(localityId));
      if (q.trim()) params.set('q', q.trim());
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
      }
      const res = await apiRequest<{ vendors: Array<any> }>(`/vendors?${params.toString()}`);
      setVendors(res.vendors);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, [sector, categoryId, governorateId, localityId, q, coords]);

  const handleUseNearest = () => {
    if (!navigator.geolocation) {
      setCoords({ lat: 31.0409, lng: 30.4699 }); // Damanhour center fallback
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setCoords({ lat: 31.0409, lng: 30.4699 })
    );
  };

  const openQrActivation = async (vendor: any, offer: any) => {
    if (!user || user.role !== 'MEMBER') {
      onNeedAuth();
      return;
    }
    try {
      const res = await apiRequest<{ passes: Array<any> }>('/passes');
      setQrDialog({ vendor, offer, passes: res.passes, qrResult: null });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const generateQrForPass = async (passId: number) => {
    if (!qrDialog) return;
    setError(null);
    try {
      const res = await apiRequest<any>('/passes/activate', {
        method: 'POST',
        body: JSON.stringify({ passId, offerId: qrDialog.offer.id }),
      });
      setQrDialog({ ...qrDialog, qrResult: res });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintDialog) return;
    try {
      await apiRequest('/complaints', {
        method: 'POST',
        body: JSON.stringify({
          vendorId: complaintDialog.vendor.id,
          offerId: complaintDialog.offer?.id,
          governorateId,
          complaintType: 'DISCOUNT_NON_COMPLIANCE',
          descriptionAr: complaintDesc,
        }),
      });
      setComplaintDialog(null);
      setComplaintDesc('');
      setSuccess('تم تسجيل بلاغ عدم الالتزام بالخصم بنجاح وسيتم متابعته من خدمة الأعضاء');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/vendor-suggestions', {
        method: 'POST',
        body: JSON.stringify({
          governorateId,
          localityId: suggestForm.localityId ? Number(suggestForm.localityId) : undefined,
          vendorName: suggestForm.vendorName,
          sector: suggestForm.sector,
          phone: suggestForm.phone,
          addressText: suggestForm.addressText,
          notesAr: suggestForm.notesAr,
        }),
      });
      setSuggestDialog(false);
      setSuggestForm({ vendorName: '', sector: 'MEDICAL', localityId: '', phone: '', addressText: '', notesAr: '' });
      setSuccess('تم إرسال اقتراح المورد الجديد للجنة التعاقدات بنجاح');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const visibleCats = categories.filter((c) => sector === 'ALL' || c.sector === sector);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F2744]">دليل الخدمات الطبية والخصومات التجارية المعتمدة</h1>
          <p className="text-sm text-slate-600 mt-1">
            تظهر فقط الجهات المعتمدة رسمياً والسارية تعاقدياً (BR-03) — يمكن تغيير المحافظة والمركز من الشريط العلوي
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleUseNearest}>
            <Compass className="w-4 h-4 text-[#0F2744]" />
            <span>{coords ? 'مرتب حسب الأقرب' : 'تحديد الأقرب جغرافياً'}</span>
          </Button>
          <Button
            variant="gold"
            size="sm"
            onClick={() => (user ? setSuggestDialog(true) : onNeedAuth())}
          >
            <PlusCircle className="w-4 h-4" />
            <span>اقترح مورداً جديداً</span>
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}
      {success && <SuccessBanner message={success} onClose={() => setSuccess(null)} />}

      {/* Filters Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث باسم المورد، التخصص، الخدمة، دمنهور..."
              className="w-full border border-slate-300 rounded-lg pr-9 pl-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F2744]"
            />
          </div>

          <select
            value={sector}
            onChange={(e) => {
              setSector(e.target.value as 'ALL' | 'MEDICAL' | 'COMMERCIAL');
              setCategoryId('');
            }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">جميع القطاعات (طبي + تجاري)</option>
            <option value="MEDICAL">القطاع الطبي (9 فئات)</option>
            <option value="COMMERCIAL">القطاع التجاري (6 فئات)</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="">كل التصنيفات الفرعية</option>
            {visibleCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : vendors.length === 0 ? (
        <EmptyState
          title="لا توجد جهات متعاقدة مطابقة للبحث الحالي"
          subtitle="جرّب تغيير المركز أو إزالة الفلاتر أو اختيار محافظة أخرى من أعلى الصفحة."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vendors.map((v) => (
            <Card key={v.id} className="p-5 flex flex-col justify-between hover:border-[#C59B27] transition-colors">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#9A7414] bg-[#F7EFE0] px-2 py-0.5 rounded">
                      {v.category_name}
                    </span>
                    <h3 className="font-bold text-lg text-[#0F2744] mt-1">{v.trade_name}</h3>
                  </div>
                  <StatusBadge status="LIVE" label={`حتى ${v.maxDiscount}%`} />
                </div>

                <div className="space-y-1.5 text-xs text-slate-600">
                  {v.branches.map((b: any) => (
                    <div key={b.id} className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0F2744] shrink-0 mt-0.5" />
                      <span>
                        <strong>{b.branch_name}:</strong> {b.address_text} ({b.locality_name})
                        {b.distanceKm !== null && (
                          <span className="text-emerald-700 font-semibold"> • {b.distanceKm} كم</span>
                        )}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>{v.contact_phone}</span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  {v.offers.map((o: any) => (
                    <div key={o.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-slate-900">{o.service_name}</span>
                        <span className="font-extrabold text-sm text-emerald-700">{o.discount_percent}%</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{o.terms_ar}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Button size="sm" onClick={() => openQrActivation(v, o)}>
                          <QrCode className="w-3.5 h-3.5" />
                          <span>تفعيل رمز الخصم</span>
                        </Button>
                        <WhatsAppButton
                          phone={v.whatsapp_number || v.contact_phone}
                          entityName={v.trade_name}
                          serviceName={o.service_name}
                          serviceCode={o.service_code}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-200 text-xs">
                <button
                  onClick={() => setSelectedVendor(v)}
                  className="font-bold text-[#0F2744] hover:underline"
                >
                  مصفوفة الفروع والخصومات
                </button>
                <button
                  onClick={() => (user ? setComplaintDialog({ vendor: v, offer: v.offers[0] }) : onNeedAuth())}
                  className="inline-flex items-center gap-1 text-red-700 hover:underline font-semibold"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>إبلاغ عدم التزام</span>
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Vendor Detail Dialog */}
      <Dialog
        open={Boolean(selectedVendor)}
        title={selectedVendor ? `${selectedVendor.trade_name} (${selectedVendor.vendor_code})` : ''}
        onClose={() => setSelectedVendor(null)}
      >
        {selectedVendor && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-bold text-[#0F2744] mb-2">الفروع المعتمدة</h4>
              <div className="space-y-2">
                {selectedVendor.branches.map((b: any) => (
                  <div key={b.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="font-bold">{b.branch_name} — {b.locality_name} ({b.governorate_name})</p>
                    <p className="text-slate-600 text-xs mt-1">{b.address_text} | هاتف: {b.phone}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-bold text-[#0F2744] mb-2">مصفوفة الخصومات</h4>
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2 text-right">الكود</th>
                    <th className="p-2 text-right">الخدمة / المنتج</th>
                    <th className="p-2 text-right">الخصم</th>
                    <th className="p-2 text-right">الشروط</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedVendor.offers.map((o: any) => (
                    <tr key={o.id} className="border-t border-slate-200">
                      <td className="p-2 font-mono">{o.service_code}</td>
                      <td className="p-2 font-semibold">{o.service_name}</td>
                      <td className="p-2 font-bold text-emerald-700">{o.discount_percent}%</td>
                      <td className="p-2 text-slate-600">{o.terms_ar}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Dialog>

      {/* QR Activation Dialog */}
      <Dialog
        open={Boolean(qrDialog)}
        title="تفعيل رمز الخصم الرقمي (QR)"
        onClose={() => setQrDialog(null)}
      >
        {qrDialog && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
              <p className="font-bold text-[#0F2744]">{qrDialog.vendor.trade_name}</p>
              <p className="text-xs text-slate-600">
                {qrDialog.offer.service_name} — خصم {qrDialog.offer.discount_percent}% ({qrDialog.offer.service_code})
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">اختر حامل البطاقة المعتمد لتوليد رمز الاستحقاق:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {qrDialog.passes.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => generateQrForPass(p.id)}
                    className="p-3 rounded-xl border border-slate-300 hover:border-[#0F2744] text-right bg-white"
                  >
                    <p className="font-bold text-sm text-[#0F2744]">{p.holder_name}</p>
                    <p className="text-xs text-slate-500">
                      {p.relationship === 'ENGINEER' ? 'المهندس العضو' : p.relationship === 'SPOUSE' ? 'الزوج/الزوجة' : p.relationship} • {p.pass_code}
                    </p>
                  </button>
                ))}
              </div>
            </div>
            {qrDialog.qrResult && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col items-center text-center gap-3">
                <div
                  className="bg-white p-3 rounded-xl border border-slate-200"
                  dangerouslySetInnerHTML={{ __html: qrDialog.qrResult.qrSvg }}
                />
                <p className="text-xs font-bold text-emerald-900">
                  الرمز صالح لمدة {qrDialog.qrResult.ttlSeconds} ثانية • خالٍ من الرقم القومي
                </p>
                <code className="text-[10px] bg-white px-2 py-1 rounded border border-emerald-200 break-all max-w-full">
                  {qrDialog.qrResult.qrToken}
                </code>
              </div>
            )}
          </div>
        )}
      </Dialog>

      {/* Report Non-Compliance Dialog */}
      <Dialog
        open={Boolean(complaintDialog)}
        title="الإبلاغ عن عدم الالتزام بالخصم"
        onClose={() => setComplaintDialog(null)}
      >
        <form onSubmit={submitComplaint} className="space-y-4">
          <p className="text-sm text-slate-700">
            المورد: <strong>{complaintDialog?.vendor.trade_name}</strong>
          </p>
          <textarea
            required
            rows={4}
            value={complaintDesc}
            onChange={(e) => setComplaintDesc(e.target.value)}
            placeholder="اشرح تفاصيل الواقعة أو عدم الالتزام بنسبة الخصم المعلنة..."
            className="w-full border border-slate-300 rounded-lg p-3 text-sm"
          />
          <Button type="submit" variant="danger">إرسال البلاغ للإدارة المختصة</Button>
        </form>
      </Dialog>

      {/* Suggest New Vendor Dialog */}
      <Dialog open={suggestDialog} title="اقتراح مورد جديد للتعاقد" onClose={() => setSuggestDialog(false)}>
        <form onSubmit={submitSuggestion} className="space-y-3 text-sm">
          <input
            required
            placeholder="اسم المستشفى / المعمل / الشركة المقترحة"
            value={suggestForm.vendorName}
            onChange={(e) => setSuggestForm({ ...suggestForm, vendorName: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={suggestForm.sector}
              onChange={(e) => setSuggestForm({ ...suggestForm, sector: e.target.value })}
              className="border border-slate-300 rounded-lg px-3 py-2"
            >
              <option value="MEDICAL">قطاع طبي</option>
              <option value="COMMERCIAL">قطاع تجاري</option>
            </select>
            <select
              value={suggestForm.localityId}
              onChange={(e) => setSuggestForm({ ...suggestForm, localityId: e.target.value })}
              className="border border-slate-300 rounded-lg px-3 py-2"
            >
              <option value="">اختر المركز / المدينة</option>
              {localities.map((l) => (
                <option key={l.id} value={l.id}>{l.name_ar}</option>
              ))}
            </select>
          </div>
          <input
            placeholder="رقم الهاتف (اختياري)"
            value={suggestForm.phone}
            onChange={(e) => setSuggestForm({ ...suggestForm, phone: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <input
            placeholder="العنوان"
            value={suggestForm.addressText}
            onChange={(e) => setSuggestForm({ ...suggestForm, addressText: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <textarea
            rows={3}
            placeholder="ملاحظات إضافية"
            value={suggestForm.notesAr}
            onChange={(e) => setSuggestForm({ ...suggestForm, notesAr: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2"
          />
          <Button type="submit">إرسال الاقتراح</Button>
        </form>
      </Dialog>
    </div>
  );
}
