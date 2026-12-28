// نموذج الاشتراك في النشرة العلمية — يرسل البريد إلى الخادم (/api/subscribe)
// على GitHub Pages تُوجَّه الطلبات إلى خدمة Vercel عبر newsletter-config.js
(function () {
    'use strict';

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const form = document.querySelector('.newsletter-form');
    if (!form) return;

    function apiUrl(path) {
        if (window.SunnahNewsletter && typeof window.SunnahNewsletter.apiUrl === 'function') {
            return window.SunnahNewsletter.apiUrl(path);
        }
        return path;
    }

    let hideTimer = null;

    function showNotification(message, type) {
        document.querySelectorAll('.newsletter-notification').forEach(function (n) { n.remove(); });
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }

        const kind = type === 'success' || type === 'error' ? type : 'info';
        const el = document.createElement('div');
        el.className = 'newsletter-notification newsletter-notification--' + kind;
        el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
        el.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
        el.textContent = message;
        document.body.appendChild(el);

        hideTimer = setTimeout(function () {
            el.classList.add('is-hiding');
            setTimeout(function () { el.remove(); }, 260);
        }, 6000);
    }

    form.addEventListener('submit', async function (e) {
        e.preventDefault();

        const emailInput = form.querySelector('input[type="email"]');
        const honeypot = form.querySelector('input[name="website"]');
        const submitBtn = form.querySelector('button[type="submit"]');
        if (!emailInput || !submitBtn) return;

        const email = emailInput.value.trim();
        if (!EMAIL_RE.test(email)) {
            showNotification('يرجى إدخال بريد إلكتروني صحيح.', 'error');
            emailInput.focus();
            return;
        }

        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'جاري الاشتراك...';
        form.setAttribute('aria-busy', 'true');

        try {
            const response = await fetch(apiUrl('/api/subscribe'), {
                method: 'POST',
                mode: 'cors',
                credentials: 'omit',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email,
                    source: form.dataset.source || 'footer',
                    website: honeypot ? honeypot.value : ''
                })
            });

            let data = null;
            try { data = await response.json(); } catch (err) { data = null; }

            if (response.ok && data && data.success) {
                if (data.alreadySubscribed) {
                    showNotification(data.message || 'هذا البريد مشترك بالفعل في النشرة العلمية.', 'info');
                } else {
                    form.reset();
                    showNotification(data.message || 'تم الاشتراك بنجاح.', 'success');
                }
            } else {
                showNotification(
                    (data && data.message) || 'تعذّر إكمال الاشتراك، يرجى المحاولة لاحقاً.',
                    response.status === 503 ? 'error' : 'info'
                );
            }
        } catch (err) {
            showNotification('تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
            form.removeAttribute('aria-busy');
        }
    });
})();
