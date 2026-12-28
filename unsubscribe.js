// صفحة إلغاء الاشتراك — تقرأ الرمز من الرابط وتستدعي /api/unsubscribe
// على GitHub Pages تُوجَّه الطلبات إلى خدمة Vercel عبر newsletter-config.js
(function () {
    'use strict';

    function apiUrl(path) {
        if (window.SunnahNewsletter && typeof window.SunnahNewsletter.apiUrl === 'function') {
            return window.SunnahNewsletter.apiUrl(path);
        }
        return path;
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const iconEl = document.getElementById('status-icon');
    const titleEl = document.getElementById('status-title');
    const messageEl = document.getElementById('status-message');

    function setState(kind, title, message, iconClass) {
        iconEl.className = 'status-icon is-' + kind;
        iconEl.textContent = '';
        const icon = document.createElement('i');
        icon.className = iconClass;
        iconEl.appendChild(icon);
        titleEl.textContent = title;
        messageEl.textContent = message;
    }

    const params = new URLSearchParams(window.location.search);
    const token = (params.get('token') || '').trim();

    if (!UUID_RE.test(token)) {
        setState(
            'error',
            'رابط غير صالح',
            'رابط إلغاء الاشتراك غير مكتمل أو غير صحيح. تأكد من فتح الرابط كما ورد في البريد الإلكتروني.',
            'fas fa-circle-xmark'
        );
        return;
    }

    fetch(apiUrl('/api/unsubscribe'), {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token })
    })
        .then(function (res) {
            return res.json().catch(function () { return null; }).then(function (data) {
                return { ok: res.ok, data: data };
            });
        })
        .then(function (result) {
            if (result.ok && result.data && result.data.success) {
                setState(
                    'success',
                    'تم إلغاء الاشتراك',
                    result.data.message || 'لم يعد بريدك الإلكتروني ضمن قائمة النشرة العلمية.',
                    'fas fa-circle-check'
                );
            } else {
                setState(
                    'error',
                    'تعذّر إلغاء الاشتراك',
                    (result.data && result.data.message) || 'الرابط غير صالح أو حدث خطأ أثناء إلغاء الاشتراك.',
                    'fas fa-circle-xmark'
                );
            }
        })
        .catch(function () {
            setState(
                'error',
                'تعذّر الاتصال بالخادم',
                'تحقق من اتصالك بالإنترنت ثم أعد تحميل الصفحة للمحاولة مرة أخرى.',
                'fas fa-circle-xmark'
            );
        });
})();
