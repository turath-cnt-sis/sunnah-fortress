'use strict';

const { getSupabaseConfig, isUuid } = require('./config');
const { HttpError } = require('./http');

const REQUEST_TIMEOUT_MS = 10000;
const CSV_PAGE_SIZE = 1000;
const CSV_MAX_ROWS = 50000;

function ensureConfigured() {
    const { url, key, configured } = getSupabaseConfig();
    if (!configured) {
        throw new HttpError(
            503,
            'خدمة النشرة العلمية غير مهيأة على الخادم بعد. يرجى المحاولة لاحقاً.',
            'not_configured'
        );
    }
    return { url, key };
}

async function restRequest(path, options) {
    const opts = options || {};
    const { url, key } = ensureConfigured();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const headers = {
        apikey: key,
        Authorization: 'Bearer ' + key,
        Accept: 'application/json'
    };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.headers) Object.assign(headers, opts.headers);

    let response;
    try {
        response = await fetch(url + '/rest/v1/' + path, {
            method: opts.method || 'GET',
            headers,
            body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
            signal: controller.signal
        });
    } catch (err) {
        console.error('[newsletter-store] network error:', err && err.message ? err.message : err);
        throw new HttpError(502, 'تعذّر الاتصال بخدمة قاعدة البيانات، يرجى المحاولة لاحقاً.', 'upstream_error');
    } finally {
        clearTimeout(timer);
    }

    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch (e) {
            data = text;
        }
    }

    if (!response.ok) {
        console.error(
            '[newsletter-store] supabase error',
            response.status,
            typeof data === 'string' ? data.slice(0, 300) : JSON.stringify(data).slice(0, 300)
        );
        throw new HttpError(502, 'حدث خطأ في خدمة قاعدة البيانات، يرجى المحاولة لاحقاً.', 'upstream_error');
    }

    return { data, headers: response.headers, status: response.status };
}

async function rpc(fnName, args) {
    const result = await restRequest('rpc/' + fnName, {
        method: 'POST',
        body: args || {}
    });
    return result.data;
}

// ------------------------------------------------------------
// العمليات الأساسية
// ------------------------------------------------------------

async function subscribe(email, source) {
    const result = await rpc('subscribe_email', {
        p_email: email,
        p_source: source
    });
    if (!result || typeof result !== 'object') {
        return { success: false, message: 'تعذّر إكمال الاشتراك، يرجى المحاولة لاحقاً.' };
    }
    return result;
}

async function unsubscribeByToken(token) {
    if (!isUuid(token)) {
        return { success: false, message: 'رابط إلغاء الاشتراك غير صالح.' };
    }
    const result = await rpc('unsubscribe_token', { p_token: token });
    if (!result || typeof result !== 'object') {
        return { success: false, message: 'تعذّر إلغاء الاشتراك، يرجى المحاولة لاحقاً.' };
    }
    return result;
}

async function getStats() {
    const data = await rpc('newsletter_stats', {});
    const stats = data && typeof data === 'object' ? data : {};
    return {
        total: Number(stats.total) || 0,
        confirmed: Number(stats.confirmed) || 0,
        unsubscribed: Number(stats.unsubscribed) || 0,
        pending: Number(stats.pending) || 0,
        last7: Number(stats.last7) || 0,
        last30: Number(stats.last30) || 0
    };
}

function mapSubscriber(row) {
    return {
        id: row.id,
        email: row.email,
        status: row.status,
        source: row.source || '',
        subscribedAt: row.subscribed_at,
        unsubscribedAt: row.unsubscribed_at || null
    };
}

function sanitizeSearch(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9@.+-]/g, '').slice(0, 80);
}

async function listSubscribers(options) {
    const opts = options || {};
    const page = Math.max(1, parseInt(opts.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(opts.pageSize, 10) || 20));
    const status = opts.status === 'confirmed' || opts.status === 'unsubscribed' ? opts.status : null;
    const search = sanitizeSearch(opts.search);

    const params = new URLSearchParams();
    params.set('select', 'id,email,status,source,subscribed_at,unsubscribed_at');
    params.set('order', 'subscribed_at.desc');
    params.set('limit', String(pageSize));
    params.set('offset', String((page - 1) * pageSize));
    if (status) params.set('status', 'eq.' + status);
    if (search) params.set('email_normalized', 'ilike.*' + search + '*');

    const result = await restRequest('subscribers?' + params.toString(), {
        headers: { Prefer: 'count=exact' }
    });

    const rows = Array.isArray(result.data) ? result.data : [];
    let total = rows.length;
    const contentRange = result.headers.get('content-range') || '';
    const totalPart = contentRange.split('/')[1];
    if (totalPart !== undefined && totalPart !== '*') {
        const parsed = parseInt(totalPart, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) total = parsed;
    }

    return {
        rows: rows.map(mapSubscriber),
        total,
        page,
        pageSize
    };
}

async function deleteSubscriber(id) {
    if (!isUuid(id)) {
        throw new HttpError(400, 'معرّف المشترك غير صالح.');
    }
    const result = await restRequest('subscribers?id=eq.' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' }
    });
    return Array.isArray(result.data) && result.data.length > 0;
}

async function listAllForCsv() {
    const all = [];
    for (let offset = 0; offset < CSV_MAX_ROWS; offset += CSV_PAGE_SIZE) {
        const params = new URLSearchParams();
        params.set('select', 'email,status,source,subscribed_at,unsubscribed_at');
        params.set('order', 'subscribed_at.desc');
        params.set('limit', String(CSV_PAGE_SIZE));
        params.set('offset', String(offset));
        const result = await restRequest('subscribers?' + params.toString(), {});
        const rows = Array.isArray(result.data) ? result.data : [];
        all.push(...rows);
        if (rows.length < CSV_PAGE_SIZE) break;
    }
    return all;
}

// المشتركون النشطون فقط مع رمز إلغاء الاشتراك — لإرسال النشرات البريدية
async function listConfirmedForMailing() {
    const confirmed = [];
    for (let offset = 0; offset < CSV_MAX_ROWS; offset += CSV_PAGE_SIZE) {
        const params = new URLSearchParams();
        params.set('select', 'email,unsubscribe_token');
        params.set('status', 'eq.confirmed');
        params.set('order', 'subscribed_at.asc');
        params.set('limit', String(CSV_PAGE_SIZE));
        params.set('offset', String(offset));
        const result = await restRequest('subscribers?' + params.toString(), {});
        const rows = Array.isArray(result.data) ? result.data : [];
        confirmed.push(...rows);
        if (rows.length < CSV_PAGE_SIZE) break;
    }
    return confirmed;
}

function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function formatDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

function buildCsv(rows) {
    const statusLabels = {
        confirmed: 'نشط',
        unsubscribed: 'ملغى',
        pending: 'قيد الانتظار'
    };
    const lines = [['البريد الإلكتروني', 'الحالة', 'المصدر', 'تاريخ الاشتراك', 'تاريخ إلغاء الاشتراك'].map(csvCell).join(',')];
    for (const row of rows) {
        lines.push([
            row.email,
            statusLabels[row.status] || row.status,
            row.source || '',
            formatDateTime(row.subscribed_at),
            formatDateTime(row.unsubscribed_at)
        ].map(csvCell).join(','));
    }
    return '\ufeff' + lines.join('\r\n') + '\r\n';
}

module.exports = {
    ensureConfigured,
    subscribe,
    unsubscribeByToken,
    getStats,
    listSubscribers,
    deleteSubscriber,
    listConfirmedForMailing,
    listAllForCsv,
    buildCsv
};
