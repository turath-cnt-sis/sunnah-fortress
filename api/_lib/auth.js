'use strict';

const crypto = require('crypto');
const { HttpError } = require('./http');

const COOKIE_NAME = 'sf_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 ساعة

function getAdminConfig() {
    const password = String(process.env.ADMIN_PASSWORD || '');
    const explicitSecret = String(process.env.ADMIN_SECRET || '');
    // إن لم يُضبط ADMIN_SECRET نشتقّ مفتاح توقيع من كلمة المرور
    const secret = explicitSecret || (password
        ? crypto.createHash('sha256').update('sunnah-fortress-admin:' + password).digest('hex')
        : '');
    return { password, secret, configured: Boolean(password && secret) };
}

function sign(payload, secret) {
    return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function createSessionToken(ttlMs) {
    const { secret, configured } = getAdminConfig();
    if (!configured) return null;
    const now = Date.now();
    const ttl = typeof ttlMs === 'number' ? ttlMs : SESSION_TTL_MS;
    const payload = Buffer.from(JSON.stringify({ iat: now, exp: now + ttl })).toString('base64url');
    return payload + '.' + sign(payload, secret);
}

function verifySessionToken(token) {
    const { secret, configured } = getAdminConfig();
    if (!configured || typeof token !== 'string') return false;
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    const expected = sign(payload, secret);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return Boolean(data && typeof data.exp === 'number' && data.exp > Date.now());
    } catch (e) {
        return false;
    }
}

function checkPassword(input) {
    const { password, configured } = getAdminConfig();
    if (!configured) return { ok: false, notConfigured: true };
    const a = crypto.createHash('sha256').update(String(input == null ? '' : input)).digest();
    const b = crypto.createHash('sha256').update(password).digest();
    return { ok: crypto.timingSafeEqual(a, b), notConfigured: false };
}

function parseCookies(req) {
    const header = (req.headers && req.headers.cookie) || '';
    const out = {};
    header.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const name = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (name) {
            try { out[name] = decodeURIComponent(value); } catch (e) { out[name] = value; }
        }
    });
    return out;
}

function isHttpsRequest(req) {
    if (process.env.VERCEL || process.env.VERCEL_ENV === 'production') return true;
    const proto = String((req.headers && req.headers['x-forwarded-proto']) || '').split(',')[0].trim().toLowerCase();
    return proto === 'https';
}

function buildSessionCookie(req, token, maxAgeSeconds) {
    const parts = [
        COOKIE_NAME + '=' + token,
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        'Max-Age=' + maxAgeSeconds
    ];
    if (isHttpsRequest(req)) parts.push('Secure');
    return parts.join('; ');
}

function clearSessionCookie(req) {
    return buildSessionCookie(req, '', 0);
}

function isAuthenticated(req) {
    const cookies = parseCookies(req);
    return verifySessionToken(cookies[COOKIE_NAME]);
}

// يستدعيها كل مسار إداري محمي
function requireAdmin(req) {
    const { configured } = getAdminConfig();
    if (!configured) {
        throw new HttpError(503, 'لوحة التحكم غير مهيأة على الخادم بعد.', 'not_configured');
    }
    if (!isAuthenticated(req)) {
        throw new HttpError(401, 'يرجى تسجيل الدخول أولاً.', 'unauthorized');
    }
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_MS,
    getAdminConfig,
    createSessionToken,
    verifySessionToken,
    checkPassword,
    parseCookies,
    buildSessionCookie,
    clearSessionCookie,
    isAuthenticated,
    requireAdmin
};
