'use strict';

// إعدادات الخادم — تُقرأ من متغيرات البيئة في Vercel
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getSupabaseConfig() {
    const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    return { url, key, configured: Boolean(url && key) };
}

function normalizeEmail(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
}

function isValidEmail(email) {
    return typeof email === 'string' && email.length > 0 && email.length <= 254 && EMAIL_RE.test(email);
}

function sanitizeSource(value) {
    const clean = String(value || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return clean.slice(0, 40) || 'footer';
}

function isUuid(value) {
    return typeof value === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

module.exports = {
    getSupabaseConfig,
    normalizeEmail,
    isValidEmail,
    sanitizeSource,
    isUuid
};
