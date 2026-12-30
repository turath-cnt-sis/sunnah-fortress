// لوحة متابعة النشرة العلمية — تتصل بمسارات الخادم /api/admin/*
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const els = {
        boot: $('boot'),
        loginView: $('login-view'),
        dashboardView: $('dashboard-view'),
        setupWarning: $('setup-warning'),
        loginForm: $('login-form'),
        password: $('admin-password'),
        loginError: $('login-error'),
        loginBtn: $('login-btn'),
        logoutBtn: $('logout-btn'),
        notice: $('dash-notice'),
        statTotal: $('stat-total'),
        statConfirmed: $('stat-confirmed'),
        statUnsubscribed: $('stat-unsubscribed'),
        statLast30: $('stat-last30'),
        statLast7: $('stat-last7'),
        searchInput: $('search-input'),
        statusFilter: $('status-filter'),
        refreshBtn: $('refresh-btn'),
        exportBtn: $('export-btn'),
        sendAnnouncementBtn: $('send-announcement-btn'),
        body: $('subs-body'),
        rangeInfo: $('range-info'),
        pageInfo: $('page-info'),
        prevPage: $('prev-page'),
        nextPage: $('next-page')
    };

    const state = { page: 1, pageSize: 20, q: '', status: '', total: 0, confirmed: 0, loading: false };
    const SOURCE_LABELS = { footer: 'تذييل الموقع' };

    const dateFormatter = (typeof Intl !== 'undefined')
        ? new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
        : null;

    function formatDate(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '—';
        try { return dateFormatter ? dateFormatter.format(d) : d.toLocaleString(); } catch (e) { return d.toLocaleString(); }
    }

    function formatNumber(n) {
        const value = Number(n) || 0;
        try { return value.toLocaleString('ar-EG'); } catch (e) { return String(value); }
    }

    function showView(name) {
        els.boot.hidden = true;
        els.loginView.hidden = name !== 'login';
        els.dashboardView.hidden = name !== 'dashboard';
        els.logoutBtn.hidden = name !== 'dashboard';
    }

    function showNotConfigured() {
        els.loginForm.hidden = true;
        els.setupWarning.hidden = false;
        showView('login');
    }

    function setLoginError(message) {
        if (!message) {
            els.loginError.hidden = true;
            els.loginError.textContent = '';
            return;
        }
        els.loginError.textContent = message;
        els.loginError.hidden = false;
    }

    let noticeTimer = null;
    function flash(message, type) {
        if (noticeTimer) clearTimeout(noticeTimer);
        els.notice.className = 'alert ' + (type === 'error' ? 'alert-error' : 'alert-success');
        els.notice.textContent = '';
        const icon = document.createElement('i');
        icon.className = type === 'error' ? 'fas fa-circle-exclamation' : 'fas fa-circle-check';
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = message;
        els.notice.append(icon, text);
        els.notice.hidden = false;
        noticeTimer = setTimeout(function () { els.notice.hidden = true; }, 5000);
    }

    async function apiRequest(url, options) {
        const opts = options || {};
        const fetchOptions = {
            method: opts.method || 'GET',
            credentials: 'same-origin',
            headers: {}
        };
        if (opts.body !== undefined) {
            fetchOptions.headers['Content-Type'] = 'application/json';
            fetchOptions.body = JSON.stringify(opts.body);
        }

        const res = await fetch(url, fetchOptions);
        let data = null;
        try { data = await res.json(); } catch (e) { data = null; }

        if (res.status === 401 && opts.authRedirect !== false) {
            const err = new Error((data && data.message) || 'يرجى تسجيل الدخول أولاً.');
            err.unauthorized = true;
            throw err;
        }
        if (!res.ok || (data && data.success === false)) {
            const err = new Error((data && data.message) || 'تعذّر تنفيذ الطلب، يرجى المحاولة لاحقاً.');
            err.status = res.status;
            err.code = data && data.code;
            throw err;
        }
        return data || {};
    }

    function handleUnauthorized() {
        els.searchInput.value = '';
        els.statusFilter.value = '';
        state.q = '';
        state.status = '';
        state.page = 1;
        setLoginError('انتهت الجلسة، يرجى تسجيل الدخول مجدداً.');
        showView('login');
        els.password.focus();
    }

    // ------------------------------------------------------------
    // جدول المشتركين
    // ------------------------------------------------------------

    function setTableMessage(kind, text) {
        els.body.textContent = '';
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.className = 'table-msg' + (kind === 'error' ? ' is-error' : '');
        const icon = document.createElement('i');
        icon.setAttribute('aria-hidden', 'true');
        if (kind === 'loading') icon.className = 'fas fa-spinner fa-spin';
        else if (kind === 'error') icon.className = 'fas fa-circle-exclamation';
        else icon.className = 'fas fa-inbox';
        td.append(icon, document.createTextNode(' ' + text));
        tr.appendChild(td);
        els.body.appendChild(tr);
    }

    function renderStats(stats) {
        state.confirmed = Number(stats.confirmed) || 0;
        els.statTotal.textContent = formatNumber(stats.total);
        els.statConfirmed.textContent = formatNumber(stats.confirmed);
        els.statUnsubscribed.textContent = formatNumber(stats.unsubscribed);
        els.statLast30.textContent = formatNumber(stats.last30);
        els.statLast7.textContent = 'آخر 7 أيام: ' + formatNumber(stats.last7);
    }

    function renderRows(rows) {
        els.body.textContent = '';
        if (!rows.length) {
            const filtered = Boolean(state.q || state.status);
            setTableMessage('empty', filtered ? 'لا توجد نتائج مطابقة لبحثك.' : 'لا يوجد مشتركون حتى الآن.');
            return;
        }

        const fragment = document.createDocumentFragment();
        rows.forEach(function (row, index) {
            const tr = document.createElement('tr');

            const idxTd = document.createElement('td');
            idxTd.className = 'cell-index';
            idxTd.textContent = String((state.page - 1) * state.pageSize + index + 1);
            tr.appendChild(idxTd);

            const emailTd = document.createElement('td');
            const emailSpan = document.createElement('span');
            emailSpan.className = 'email-text';
            emailSpan.dir = 'ltr';
            emailSpan.textContent = row.email || '';
            emailTd.appendChild(emailSpan);
            tr.appendChild(emailTd);

            const dateTd = document.createElement('td');
            dateTd.className = 'cell-date';
            dateTd.textContent = formatDate(row.subscribedAt);
            tr.appendChild(dateTd);

            const sourceTd = document.createElement('td');
            sourceTd.textContent = SOURCE_LABELS[row.source] || row.source || '—';
            tr.appendChild(sourceTd);

            const statusTd = document.createElement('td');
            const badge = document.createElement('span');
            const active = row.status === 'confirmed';
            badge.className = 'badge ' + (active ? 'badge-active' : 'badge-inactive');
            badge.textContent = active ? 'نشط' : (row.status === 'pending' ? 'قيد الانتظار' : 'ملغى');
            statusTd.appendChild(badge);
            tr.appendChild(statusTd);

            const actionTd = document.createElement('td');
            actionTd.className = 'cell-action';
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-icon';
            delBtn.title = 'حذف المشترك';
            delBtn.setAttribute('aria-label', 'حذف المشترك ' + (row.email || ''));
            delBtn.dataset.id = row.id;
            delBtn.dataset.email = row.email || '';
            const trash = document.createElement('i');
            trash.className = 'fas fa-trash-can';
            trash.setAttribute('aria-hidden', 'true');
            delBtn.appendChild(trash);
            actionTd.appendChild(delBtn);
            tr.appendChild(actionTd);

            fragment.appendChild(tr);
        });
        els.body.appendChild(fragment);
    }

    function renderPager() {
        const totalPages = Math.max(1, Math.ceil(state.total / state.pageSize));
        const start = state.total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
        const end = Math.min(state.total, state.page * state.pageSize);
        els.rangeInfo.textContent = 'عرض ' + formatNumber(start) + '–' + formatNumber(end) + ' من ' + formatNumber(state.total);
        els.pageInfo.textContent = 'صفحة ' + formatNumber(state.page) + ' من ' + formatNumber(totalPages);
        els.prevPage.disabled = state.page <= 1;
        els.nextPage.disabled = state.page >= totalPages;
    }

    async function loadSubscribers() {
        if (state.loading) return;
        state.loading = true;
        setTableMessage('loading', 'جاري تحميل المشتركين...');
        els.prevPage.disabled = true;
        els.nextPage.disabled = true;

        try {
            const params = new URLSearchParams({
                page: String(state.page),
                pageSize: String(state.pageSize)
            });
            if (state.q) params.set('q', state.q);
            if (state.status) params.set('status', state.status);

            const data = await apiRequest('/api/admin/subscribers?' + params.toString());
            state.total = Number(data.total) || 0;

            const maxPage = Math.max(1, Math.ceil(state.total / state.pageSize));
            if (state.page > maxPage) {
                state.page = maxPage;
                state.loading = false;
                return loadSubscribers();
            }

            renderStats(data.stats || {});
            renderRows(Array.isArray(data.subscribers) ? data.subscribers : []);
            renderPager();
        } catch (err) {
            if (err.unauthorized) handleUnauthorized();
            else setTableMessage('error', err.message || 'تعذّر تحميل قائمة المشتركين.');
        } finally {
            state.loading = false;
        }
    }

    function scrollPanelIntoView() {
        const panel = els.dashboardView.querySelector('.panel');
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ------------------------------------------------------------
    // الأحداث
    // ------------------------------------------------------------

    els.loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const password = els.password.value;
        if (!password) {
            setLoginError('يرجى إدخال كلمة المرور.');
            els.password.focus();
            return;
        }
        setLoginError('');
        const original = els.loginBtn.innerHTML;
        els.loginBtn.disabled = true;
        els.loginBtn.textContent = 'جاري التحقق...';
        try {
            await apiRequest('/api/admin/login', {
                method: 'POST',
                body: { password: password },
                authRedirect: false
            });
            els.password.value = '';
            state.page = 1;
            state.q = '';
            state.status = '';
            els.searchInput.value = '';
            els.statusFilter.value = '';
            showView('dashboard');
            await loadSubscribers();
        } catch (err) {
            if (err.code === 'not_configured') showNotConfigured();
            else setLoginError(err.message || 'كلمة المرور غير صحيحة.');
        } finally {
            els.loginBtn.disabled = false;
            els.loginBtn.innerHTML = original;
        }
    });

    els.logoutBtn.addEventListener('click', async function () {
        els.logoutBtn.disabled = true;
        try {
            await apiRequest('/api/admin/logout', { method: 'POST', authRedirect: false });
        } catch (e) { /* تجاهل أخطاء الشبكة عند الخروج */ }
        els.logoutBtn.disabled = false;
        setLoginError('');
        state.page = 1;
        state.q = '';
        state.status = '';
        els.password.value = '';
        showView('login');
        els.password.focus();
    });

    let searchTimer = null;
    els.searchInput.addEventListener('input', function () {
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
            const value = els.searchInput.value.trim();
            if (value === state.q) return;
            state.q = value;
            state.page = 1;
            loadSubscribers();
        }, 350);
    });

    els.statusFilter.addEventListener('change', function () {
        state.status = els.statusFilter.value;
        state.page = 1;
        loadSubscribers();
    });

    els.refreshBtn.addEventListener('click', function () {
        loadSubscribers();
    });

    els.prevPage.addEventListener('click', function () {
        if (state.page > 1) {
            state.page -= 1;
            loadSubscribers();
            scrollPanelIntoView();
        }
    });

    els.nextPage.addEventListener('click', function () {
        const totalPages = Math.max(1, Math.ceil(state.total / state.pageSize));
        if (state.page < totalPages) {
            state.page += 1;
            loadSubscribers();
            scrollPanelIntoView();
        }
    });

    els.body.addEventListener('click', async function (e) {
        const btn = e.target.closest('button[data-id]');
        if (!btn) return;
        const email = btn.dataset.email;
        if (!window.confirm('هل تريد حذف المشترك "' + email + '" نهائياً؟')) return;
        btn.disabled = true;
        try {
            await apiRequest('/api/admin/subscribers?id=' + encodeURIComponent(btn.dataset.id), { method: 'DELETE' });
            flash('تم حذف المشترك ' + email + '.', 'success');
            await loadSubscribers();
        } catch (err) {
            if (err.unauthorized) handleUnauthorized();
            else {
                flash(err.message || 'تعذّر حذف المشترك.', 'error');
                btn.disabled = false;
            }
        }
    });

    els.exportBtn.addEventListener('click', async function () {
        const original = els.exportBtn.innerHTML;
        els.exportBtn.disabled = true;
        els.exportBtn.textContent = 'جاري التصدير...';
        try {
            const res = await fetch('/api/admin/subscribers?format=csv', { credentials: 'same-origin' });
            if (res.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!res.ok) {
                let message = 'تعذّر تصدير الملف.';
                try {
                    const data = await res.json();
                    if (data && data.message) message = data.message;
                } catch (e) { /* ليست استجابة JSON */ }
                throw new Error(message);
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const datePart = new Date().toISOString().slice(0, 10);
            link.href = url;
            link.download = 'newsletter-subscribers-' + datePart + '.csv';
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
            flash('تم تجهيز ملف CSV للتحميل.', 'success');
        } catch (err) {
            flash(err.message || 'تعذّر تصدير الملف.', 'error');
        } finally {
            els.exportBtn.disabled = false;
            els.exportBtn.innerHTML = original;
        }
    });

    els.sendAnnouncementBtn.addEventListener('click', async function () {
        const count = state.confirmed;
        const warning = count > 300
            ? '\n\nتنبيه: عدد المشتركين النشطين أكبر من الحد اليومي المجاني في Brevo (300 رسالة/يوم)، فقد تفشل بعض الرسائل. راجع خطة حسابك قبل المتابعة.'
            : '';
        if (!window.confirm('سيتم إرسال إعلان تحديث التطبيق 1.2 عبر Brevo إلى ' + formatNumber(count) + ' مشترك نشط.' + warning + '\nهل أنت متأكد؟')) return;
        const original = els.sendAnnouncementBtn.innerHTML;
        els.sendAnnouncementBtn.disabled = true;
        els.sendAnnouncementBtn.textContent = 'جاري إرسال الإعلان...';
        try {
            const data = await apiRequest('/api/admin/send-announcement', {
                method: 'POST',
                body: { confirm: true }
            });
            let message = 'تم إرسال إعلان التحديث إلى ' + formatNumber(data.sent) + ' من ' + formatNumber(data.total) + ' مشتركاً.';
            if (data.failedCount > 0) message += ' فشل إرسال ' + formatNumber(data.failedCount) + ' رسالة.';
            flash(message, data.failedCount > 0 ? 'error' : 'success');
        } catch (err) {
            if (err.unauthorized) handleUnauthorized();
            else flash(err.message || 'تعذّر إرسال الإعلان.', 'error');
        } finally {
            els.sendAnnouncementBtn.disabled = false;
            els.sendAnnouncementBtn.innerHTML = original;
        }
    });

    // ------------------------------------------------------------
    // البدء: التحقق من الجلسة
    // ------------------------------------------------------------

    async function init() {
        try {
            const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
            const data = await res.json().catch(function () { return {}; });
            if (!data.configured) {
                showNotConfigured();
                return;
            }
            if (data.authenticated) {
                showView('dashboard');
                await loadSubscribers();
            } else {
                showView('login');
                els.password.focus();
            }
        } catch (err) {
            showView('login');
            setLoginError('تعذّر الاتصال بالخادم. تحقق من اتصالك ثم أعد تحميل الصفحة.');
        }
    }

    init();
})();
