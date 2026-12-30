'use strict';

// إعدادات الخادم — تُقرأ من متغيرات البيئة في Vercel
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getSupabaseConfig() {
    const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    return { url, key, configured: Boolean(url && key) };
}

function getBrevoConfig() {
    const apiKey = String(process.env.BREVO_API_KEY || '').trim();
    const senderEmail = String(process.env.BREVO_SENDER_EMAIL || '').trim().toLowerCase();
    const senderName = String(process.env.BREVO_SENDER_NAME || 'منصة حصن السنة').trim().slice(0, 80) || 'منصة حصن السنة';
    const siteUrl = String(process.env.SITE_URL || 'https://sunnah-fortress.vercel.app').trim().replace(/\/+$/, '');
    return {
        apiKey,
        senderEmail,
        senderName,
        siteUrl,
        configured: Boolean(apiKey && isValidEmail(senderEmail))
    };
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
    getBrevoConfig,
    normalizeEmail,
    isValidEmail,
    sanitizeSource,
    isUuid
};
