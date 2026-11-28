# مجلد الويب سايت — المنظومة الرقمية لنقابة المهندسين (`website`)

تم تجميع كل الملفات الخاصة بموقع الويب في هذا المجلد لسهولة الوصول إليها أو نشرها:

| المجلد / الملف | الوصف |
|---|---|
| `dist/` | **النسخة المبنية الجاهزة للنشر (Production Build)** — ملفات `index.html` و CSS و JS الجاهزة للرفع على أي استضافة أو خادم ويب. |
| `frontend/` | **الكود المصدري للواجهة الأمامية (React + Vite + Tailwind)** — الصفحات (`HomePortal`, `ServicesDirectory`, `IdentityFamilyPage`, `MemberPortal`, `VendorPortal`, `AdminDashboard`, `ModulesHub`) والمكونات. |
| `backend/` | **الخادم الخلفي (API)** الخاص بالموقع (`apps/api`). |
| `database/` | **ملفات قاعدة البيانات والـ Migrations** (`database`). |
| `shared/` | **الحزمة المشتركة (`@syndicate/shared`)** التي تضم الشعارات والأنواع المشتركة بين الواجهة والخادم. |
| `assets/logos/` | **ملفات الشعارات بصيغة SVG** لنقابة البحيرة واللجان. |
| `start-website.bat` | **ملف تشغيل سريع** لفتح الخادم الخلفي والواجهة الأمامية معاً وفتح المتصفح على `http://localhost:5173`. |

## ملاحظة
تم الاحتفاظ بالمشروع الأصلي داخل `engineers-syndicate-platform/` أيضاً حتى لا تتعطل روابط الـ npm workspaces أو تطبيق الموبايل.
