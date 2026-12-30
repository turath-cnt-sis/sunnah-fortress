'use strict';

const { getBrevoConfig, isValidEmail, isUuid } = require('./config');
const { HttpError } = require('./http');
const store = require('./store');

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const REQUEST_TIMEOUT_MS = 15000;
const SEND_BATCH_SIZE = 5;
const RELEASE_PAGE_URL = 'https://github.com/turath-cnt-sis/sunnah-fortress/releases/tag/android-v3';
const DIRECT_APK_URL = 'https://github.com/turath-cnt-sis/sunnah-fortress/releases/download/android-v3/Sunnah-Fortress-1.2.apk';
const ANNOUNCEMENT_SUBJECT = 'تحديث جديد لتطبيق حصن السنة (1.2) — تفعيل التحديث التلقائي';

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildAnnouncementEmail(unsubscribeUrl) {
    const subject = ANNOUNCEMENT_SUBJECT;
    const lines = [
        'السلام عليكم ورحمة الله وبركاته،',
        '',
        'يسعدنا إعلامكم بصدور النسخة الجديدة من تطبيق حصن السنة (الإصدار 1.2).',
        '',
        'ما الجديد؟',
        '- تحديث المحتوى تلقائيًّا: يعرض التطبيق الآن أحدث نسخة من الموقع فور نشرها، مع بقاء النسخة المدمجة تعمل دون اتصال عند انقطاع الشبكة.',
        '- تنبيهات التحديث: يفحص التطبيق عند تشغيله أحدث إصدار منشور، وينبّهك عند توفر تحديث جديد مع إمكانية التثبيت من داخل التطبيق.',
        '- فصل المفاهيم: نافذة مستقلة لتعريف «الحداثة» وأخرى لتعريف «الاستشراق» ضمن قسم «مفاهيم وتعريفات».',
        '',
        'تحديث التطبيق:',
        'صفحة الإصدار: ' + RELEASE_PAGE_URL,
        'الرابط المباشر لملف APK: ' + DIRECT_APK_URL,
        '',
        'ملحوظة: إن كنت تستعمل نسخة أقدم من 1.2، ثبّت هذه النسخة يدويًّا مرة واحدة، وستصلك تنبيهات التحديثات القادمة تلقائيًّا داخل التطبيق بإذن الله.',
        '',
        'ويمكنكم دائمًا تصفح المنصة عبر الموقع: https://sunnah-fortress.vercel.app',
        '',
        'جزاكم الله خيرًا على اشتراككم ومتابعتكم.',
        '— فريق منصة حصن السنة',
        '',
        'لإلغاء الاشتراك في النشرة العلمية اضغط: ' + unsubscribeUrl
    ];
    const text = lines.join('\n');

    const item = (t) => '<li style="margin:0 0 8px;line-height:1.9">' + t + '</li>';
    const html = [
        '<div dir="rtl" lang="ar" style="font-family:Tahoma,Arial,sans-serif;direction:rtl;text-align:right;color:#1f2a24;line-height:1.9;max-width:640px;margin:0 auto;padding:24px">',
        '<p>السلام عليكم ورحمة الله وبركاته،</p>',
        '<p>يسعدنا إعلامكم بصدور النسخة الجديدة من <strong>تطبيق حصن السنة (الإصدار 1.2)</strong>.</p>',
        '<h2 style="color:#08731f;font-size:1.15rem;margin:20px 0 8px">ما الجديد؟</h2>',
        '<ul style="padding-right:20px;margin:0 0 16px">',
        item('<strong>تحديث المحتوى تلقائيًّا:</strong> يعرض التطبيق الآن أحدث نسخة من الموقع فور نشرها، مع بقاء النسخة المدمجة تعمل دون اتصال عند انقطاع الشبكة.'),
        item('<strong>تنبيهات التحديث:</strong> يفحص التطبيق عند تشغيله أحدث إصدار منشور، وينبّهك عند توفر تحديث جديد مع إمكانية التثبيت من داخل التطبيق.'),
        item('<strong>فصل المفاهيم:</strong> نافذة مستقلة لتعريف «الحداثة» وأخرى لتعريف «الاستشراق» ضمن قسم «مفاهيم وتعريفات».'),
        '</ul>',
        '<h2 style="color:#08731f;font-size:1.15rem;margin:20px 0 8px">تحديث التطبيق</h2>',
        '<p>حمّل النسخة الجديدة من <a href="' + RELEASE_PAGE_URL + '" style="color:#08731f;font-weight:bold">صفحة الإصدار على GitHub</a>، أو من <a href="' + DIRECT_APK_URL + '" style="color:#08731f;font-weight:bold">الرابط المباشر لملف APK</a>.</p>',
        '<p style="background:#fbf5e6;border:1px solid #e6d7b5;border-radius:8px;padding:10px 14px">إن كنت تستعمل نسخة أقدم من 1.2، ثبّت هذه النسخة يدويًّا مرة واحدة، وستصلك تنبيهات التحديثات القادمة تلقائيًّا داخل التطبيق بإذن الله.</p>',
        '<p>ويمكنكم دائمًا تصفح المنصة عبر الموقع: <a href="https://sunnah-fortress.vercel.app" style="color:#08731f;font-weight:bold">sunnah-fortress.vercel.app</a></p>',
        '<p>جزاكم الله خيرًا على اشتراككم ومتابعتكم.</p>',
        '<p>— فريق منصة حصن السنة</p>',
        '<hr style="border:none;border-top:1px solid #e6e3da;margin:24px 0 12px">',
        '<p style="font-size:.82rem;color:#5c6a62">لإلغاء الاشتراك في النشرة العلمية اضغط: <a href="' + escapeHtml(unsubscribeUrl) + '" style="color:#08731f">إلغاء الاشتراك</a></p>',
        '</div>'
    ].join('\n');

    return { subject, html, text };
}

function ensureBrevoConfigured() {
    const brevo = getBrevoConfig();
    if (!brevo.configured) {
        throw new HttpError(
            503,
            'خدمة البريد (Brevo) غير مهيأة على الخادم بعد. أضف BREVO_API_KEY و BREVO_SENDER_EMAIL الموثّق في إعدادات Vercel ثم أعد النشر.',
            'mail_not_configured'
        );
    }
    return brevo;
}

async function sendViaBrevo(brevo, recipient, emailContent) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
        response = await fetch(BREVO_API_URL, {
            method: 'POST',
            headers: {
                'api-key': brevo.apiKey,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                sender: { email: brevo.senderEmail, name: brevo.senderName },
                to: [{ email: recipient }],
                subject: emailContent.subject,
                htmlContent: emailContent.html,
                textContent: emailContent.text,
                tags: ['android-1.2-announcement']
            }),
            signal: controller.signal
        });
    } catch (err) {
        console.error('[brevo-mailer] network error:', err && err.message ? err.message : err);
        return false;
    } finally {
        clearTimeout(timer);
    }

    if (!response.ok) {
        const detail = await response.text().catch(() => '');
        console.error('[brevo-mailer] API error', response.status, String(detail).slice(0, 300));
        return false;
    }
    return true;
}

// إرسال إعلان تحديث التطبيق 1.2 إلى كل المشتركين النشطين، لكل مشترك رابط إلغاء خاص به
async function sendAnnouncement() {
    const brevo = ensureBrevoConfigured();
    const subscribers = await store.listConfirmedForMailing();

    let sent = 0;
    const failed = [];

    for (let i = 0; i < subscribers.length; i += SEND_BATCH_SIZE) {
        const batch = subscribers.slice(i, i + SEND_BATCH_SIZE);
        const results = await Promise.allSettled(batch.map(async (row) => {
            const email = String(row.email || '').trim();
            if (!isValidEmail(email) || !isUuid(row.unsubscribe_token)) return false;
            const unsubscribeUrl = brevo.siteUrl + '/unsubscribe?token=' + encodeURIComponent(row.unsubscribe_token);
            const content = buildAnnouncementEmail(unsubscribeUrl);
            return sendViaBrevo(brevo, email, content);
        }));
        results.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                sent += 1;
            } else {
                failed.push(batch[index].email);
            }
        });
    }

    return { total: subscribers.length, sent, failedCount: failed.length, failed };
}

module.exports = {
    ANNOUNCEMENT_SUBJECT,
    buildAnnouncementEmail,
    ensureBrevoConfigured,
    sendAnnouncement
};
