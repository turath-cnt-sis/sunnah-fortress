# نظام النشرة العلمية — دليل الإعداد

أصبحت النشرة العلمية تعمل ببنية متكاملة داخل الموقع:

- نموذج الاشتراك في تذييل الصفحة يرسل البريد إلى الوظيفة الخادمية `POST /api/subscribe`.
- المشتركون يُحفظون في قاعدة بيانات **Supabase (PostgreSQL)** وتُدار من خلال الخادم فقط.
- لوحة المتابعة `admin-newsletter.html` محمية بكلمة مرور وجلسة مشفّرة (Cookie من نوع HttpOnly) وتعرض الإحصائيات والقائمة والبحث والتصدير CSV والحذف.
- صفحة `unsubscribe.html?token=...` لإلغاء الاشتراك من روابط النشرة البريدية.

## البنية

| المسار | الوظيفة |
|---|---|
| `supabase/schema.sql` | جدول `subscribers` والدوال الآمنة (يُنفَّذ مرة واحدة في Supabase) |
| `api/subscribe.js` | اشتراك زائر (تحقق من البريد + فخ للروبوتات) |
| `api/unsubscribe.js` | إلغاء الاشتراك برمز خاص بكل مشترك |
| `api/admin/login.js` / `logout.js` / `session.js` | إدارة جلسة المشرف |
| `api/admin/subscribers.js` | عرض القائمة والإحصائيات، تصدير CSV، حذف مشترك |
| `api/_lib/` | الإعدادات والمصادقة والاتصال بـ Supabase (لا يُستدعى مباشرة من المتصفح) |
| `newsletter-config.js` | عنوان خدمة النشرة على Vercel (تستخدمه الصفحات عند فتح الموقع من GitHub Pages) |
| `newsletter-handler.js` | معالج نموذج الاشتراك في الموقع |
| `admin-newsletter.html` + `admin-newsletter.js` | لوحة متابعة المشتركين |
| `unsubscribe.html` + `unsubscribe.js` | صفحة إلغاء الاشتراك |

## الموقعان: GitHub Pages وVercel

الموقع منشور على عنوانين:

- **GitHub Pages** (استضافة ثابتة لا تشغّل الخادم): <https://turath-cnt-sis.github.io/sunnah-fortress/>
- **Vercel** (الملفات + الخادم): <https://sunnah-fortress.vercel.app>

نموذج الاشتراك وصفحة إلغاء الاشتراك في كلا العنوانين يرسلان الطلبات إلى خدمة النشرة على Vercel (`https://sunnah-fortress.vercel.app/api/...`) حيث تُخزَّن البيانات في Supabase:

- في `newsletter-config.js` يُحدَّد عنوان الخدمة `SERVICE_ORIGIN`. عند فتح الموقع من نطاق `*.github.io` يُستخدم هذا العنوان الكامل، وعند فتحه من Vercel تُستخدم مسارات نسبية من نفس الأصل.
- الخادم يسمح بهذه الطلبات العابرة للأصل عبر ترويسات CORS للأصلين `https://turath-cnt-sis.github.io` و`https://sunnah-fortress.vercel.app` فقط (إضافة أصول أخرى ممكنة عبر متغير البيئة `ALLOWED_ORIGINS`).
- **لوحة المتابعة** `/admin-newsletter` تعمل من نطاق Vercel فقط (`https://sunnah-fortress.vercel.app/admin-newsletter`) لأنها تعتمد على جلسة وكوكي من نفس الأصل.

## الخطوة 1: إنشاء قاعدة البيانات في Supabase

1. أنشئ حساباً ومشروعاً جديداً في [supabase.com](https://supabase.com) (الخطة المجانية تكفي).
2. من لوحة Supabase افتح **SQL Editor** ثم **New query**.
3. انسخ محتوى الملف `supabase/schema.sql` والصقه ثم اضغط **Run**.
   - سيُنشئ ذلك جدول `subscribers` مع تفعيل RLS ودوال `subscribe_email` و`unsubscribe_token` و`newsletter_stats`.
4. من **Project Settings > API** انسخ:
   - **Project URL** (مثل `https://xxxx.supabase.co`) → المتغير `SUPABASE_URL`.
   - **service_role** key (وليس `anon` key) → المتغير `SUPABASE_SERVICE_ROLE_KEY`.

> مفتاح `service_role` سري تماماً: يُضبط فقط في متغيرات بيئة Vercel ولا يُكتب في أي ملف داخل المستودع.

## الخطوة 2: ضبط متغيرات البيئة في Vercel

من مشروع الموقع في Vercel: **Settings > Environment Variables**، أضف المتغيرات التالية لكل البيئات (Production / Preview / Development):

| المتغير | القيمة |
|---|---|
| `SUPABASE_URL` | رابط مشروع Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | مفتاح service_role |
| `ADMIN_PASSWORD` | كلمة مرور قوية للوحة المتابعة |
| `ADMIN_SECRET` | نص عشوائي طويل (32 حرفاً فأكثر) لتوقيع جلسة المشرف — إن تُرك فارغاً يُشتقّ مفتاح تلقائياً من كلمة المرور |
| `BREVO_API_KEY` | مفتاح API الخاص بـBrevo (سري — لإرسال النشرات فقط) |
| `BREVO_SENDER_EMAIL` | البريد المُرسِل الموثّق في Brevo |
| `BREVO_SENDER_NAME` | اسم المُرسِل الظاهر للمشترك (اختياري) |

بعد إضافة المتغيرات أعد نشر المشروع (**Redeploy**). Vercel يكتشف مجلد `api/` تلقائياً ويحوّله إلى وظائف خادمية بدون أي إعداد إضافي، ولا يحتاج المشروع إلى `package.json` أو تثبيت حزم.

### ملاحظات أمنية

- الجلسة تُخزَّن في Cookie باسم `sf_admin` بخصائص `HttpOnly` و`SameSite=Strict` ومدة 12 ساعة، وتُوقَّع بـ HMAC-SHA256.
- إذا ضبطت `ADMIN_SECRET` ثم غيّرته، تُلغى كل الجلسات القائمة. وإذا لم تضبطه، يكفي تغيير `ADMIN_PASSWORD` لإلغائها.
- لا تشارك رابط لوحة المتابعة مع كلمات المرور؛ الصفحة نفسها لا تحتوي أي بيانات، والبيانات لا تُجلب إلا بعد تسجيل الدخول.
- عمليات الحذف وتغيير كلمة المرور محمية أيضاً بفحص ترويسة `Origin` ضد الطلبات العابرة للمواقع (CSRF).

## الخطوة 3: التشغيل والتجربة محلياً (اختياري)

أنشئ ملف `.env.local` في جذر المشروع (مذكور في `.gitignore` ولا يُرفع إلى Git) وضع فيه القيم نفسها، ثم:

```bash
npm install -g vercel
vercel dev
```

- إن لم تكن المتغيرات مضبوطة سيظهر للزوار: «خدمة النشرة العلمية غير مهيأة على الخادم بعد» بدلاً من رسالة نجاح وهمية.

## الخطوة 4: الاستخدام

- **الاشتراك**: من نموذج «اشترك في النشرة العلمية» أسفل الموقع.
- **لوحة المتابعة**: افتح `/admin-newsletter` ثم أدخل كلمة مرور المشرف:
  - بطاقات إحصائية: الإجمالي، النشطون، الملغون، اشتراكات آخر 30 يوماً، وآخر 7 أيام.
  - البحث بالبريد، والتصفية حسب الحالة (نشط / ملغى).
  - ترقيم الصفحات (20 مشتركاً في الصفحة).
  - تصدير CSV بترميز UTF-8 (يفتح مباشرة في Excel).
  - حذف مشترك نهائياً (مع تأكيد).
- **إلغاء الاشتراك**: أرسل للمشترك رابطاً بالشكل:
  `https://sunnah-fortress.vercel.app/unsubscribe?token=<unsubscribe_token>`
  (أو `https://turath-cnt-sis.github.io/sunnah-fortress/unsubscribe.html?token=<unsubscribe_token>` — كلاهما يستدعي الخدمة نفسها)
  حيث تجد `unsubscribe_token` في عمود المشترك داخل جدول `subscribers` في Supabase.

## إرسال النشرات البريدية عبر Brevo

يُرسَل إعلان تحديث التطبيق (1.2) عبر **Brevo** بوظيفة خادمية محمية بجلسة المشرف:

- المسار: `POST /api/admin/send-announcement` (الملف `api/admin/send-announcement.js` + المرسِل `api/_lib/mailer.js`).
- يقرأ المشتركين النشطين فقط من جدول `subscribers`، ويرسل لكل مشترك رسالة شخصية تحمل رابط إلغاء اشتراكه الخاص (`/unsubscribe?token=...`).
- يُشترط إرسال `{ "confirm": true }`، ويمكن الإطلاق من زر **«إرسال إعلان تحديث التطبيق 1.2»** في لوحة المتابعة.

### الإعداد (مرة واحدة)

1. في Brevo: وثّق البريد المُرسِل من **Senders & IP** (أو وثّق نطاقك كاملًا للأمان من الانتحال).
2. أنشئ مفتاح API من **Settings > SMTP & API > API Keys**.
3. في Vercel (**Settings > Environment Variables**) أضف: `BREVO_API_KEY` و`BREVO_SENDER_EMAIL` (واختياريًّا `BREVO_SENDER_NAME`)، ثم أعد النشر (Redeploy).
4. ادخل لوحة المتابعة واضغط زر الإرسال — ستظهر نتيجة العدّاد (المُرسَل/الفاشل).

> الخطة المجانية في Brevo تسمح بـ300 رسالة يوميًّا؛ إن تجاوز عدد المشتركين النشطين ذلك قسّم الإرسال على أيام أو رقِّ الخطة، وإلا فشلت الرسائل الزائدة وستظهر في نتيجة اللوحة.
> لا تضع مفتاح Brevo في أي ملف داخل المستودع؛ يُضبط في متغيرات بيئة Vercel فقط (وفي `.env.local` محليًّا إن لزم).

## استكشاف الأخطاء

| المشكلة | السبب والحل |
|---|---|
| «خدمة النشرة العلمية غير مهيأة على الخادم بعد» | لم تُضبط `SUPABASE_URL` أو `SUPABASE_SERVICE_ROLE_KEY` في Vercel، أو لم يُعد النشر بعد إضافتها |
| «لوحة المتابعة غير مهيأة على الخادم بعد» | `ADMIN_PASSWORD` غير مضبوط في متغيرات البيئة |
| خطأ 502 عند الاشتراك | تحقق من صحة `SUPABASE_URL` ومفتاح `service_role`، ومن تنفيذ `supabase/schema.sql` كاملاً |
| الاشتراك يعمل لكن القائمة فارغة | تأكد من أنك تنظر إلى مشروع Supabase نفسه المضبوط في Vercel |
| فشل تصدير CSV | أعد المحاولة؛ إن استمرت المشكلة تحقق من سجلات وظائف Vercel (**Deployments > Functions > Logs**) |
