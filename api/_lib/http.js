'use strict';

class HttpError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code || null;
    }
}

function setNoStore(res) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(res, status, payload, extraHeaders) {
    setNoStore(res);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (extraHeaders) {
        for (const [name, value] of Object.entries(extraHeaders)) {
            const values = Array.isArray(value) ? value : [value];
            res.setHeader(name, values.length === 1 ? values[0] : values);
        }
    }
    res.statusCode = status;
    res.end(JSON.stringify(payload));
}

function sendText(res, status, text, contentType, extraHeaders) {
    setNoStore(res);
    res.setHeader('Content-Type', contentType);
    if (extraHeaders) {
        for (const [name, value] of Object.entries(extraHeaders)) {
            res.setHeader(name, value);
        }
    }
    res.statusCode = status;
    res.end(text);
}

function allowMethods(req, res, methods) {
    if (!methods.includes(req.method)) {
        res.setHeader('Allow', methods.join(', '));
        throw new HttpError(405, 'طريقة الطلب غير مدعومة.');
    }
}

function getSearchParams(req) {
    try {
        return new URL(req.url || '/', 'http://localhost').searchParams;
    } catch (e) {
        return new URLSearchParams();
    }
}

// قراءة جسم الطلب بصيغة JSON مع حدّ أقصى للحجم
async function readJson(req, limitBytes) {
    const limit = limitBytes || 16 * 1024;

    if (req.body !== undefined && req.body !== null) {
        if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
            if (Buffer.byteLength(JSON.stringify(req.body)) > limit) {
                throw new HttpError(413, 'حجم الطلب كبير جداً.');
            }
            return req.body;
        }
        const text = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
        if (Buffer.byteLength(text) > limit) {
            throw new HttpError(413, 'حجم الطلب كبير جداً.');
        }
        return parseJson(text);
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buf.length;
        if (size > limit) {
            throw new HttpError(413, 'حجم الطلب كبير جداً.');
        }
        chunks.push(buf);
    }
    return parseJson(Buffer.concat(chunks).toString('utf8'));
}

function parseJson(text) {
    if (!text || !text.trim()) return {};
    try {
        const parsed = JSON.parse(text);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('not an object');
        }
        return parsed;
    } catch (e) {
        throw new HttpError(400, 'صيغة الطلب غير صحيحة.');
    }
}

// أصول إضافية مسموح لها بالاتصال بخدمة النشرة (مثل الموقع المنشور على GitHub Pages)
// يمكن إضافة المزيد عبر متغير البيئة ALLOWED_ORIGINS مفصولاً بفواصل.
const DEFAULT_ALLOWED_ORIGINS = [
    'https://turath-cnt-sis.github.io',
    'https://www.turath-cnt-sis.github.io',
    'https://sunnah-fortress.vercel.app'
];

function normalizeOrigin(value) {
    try {
        const parsed = new URL(String(value || '').trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
        return parsed.origin;
    } catch (e) {
        return '';
    }
}

function getAllowedOrigins() {
    const list = DEFAULT_ALLOWED_ORIGINS.slice();
    String(process.env.ALLOWED_ORIGINS || '').split(',').forEach((item) => {
        const origin = normalizeOrigin(item);
        if (origin) list.push(origin);
    });
    return new Set(list.map((item) => item.toLowerCase()));
}

// حماية من CSRF: يجب أن يطابق Origin نفس المضيف دائماً.
// للواجهات العامة (subscribe/unsubscribe) فقط يُسمح أيضاً بأصل مسموح به صراحةً
// (مثل GitHub Pages) عند تمرير allowCrossOrigin=true، مع إضافة ترويسات CORS.
function assertSameOrigin(req, res, allowCrossOrigin) {
    const rawOrigin = req.headers && req.headers.origin;
    if (!rawOrigin) return;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    let originHost = '';
    try {
        originHost = new URL(rawOrigin).host.toLowerCase();
    } catch (e) {
        originHost = '';
    }
    if (host && originHost === host) return;

    const origin = normalizeOrigin(rawOrigin);
    if (allowCrossOrigin === true && origin && getAllowedOrigins().has(origin.toLowerCase())) {
        if (res) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Vary', 'Origin');
        }
        return;
    }
    throw new HttpError(403, 'غير مسموح بهذا الطلب.');
}

// ردّ طلب الفحص المسبق (CORS preflight) للطلبات العابرة للأصل المسموح بها فقط
function handlePreflight(req, res) {
    if (req.method !== 'OPTIONS') return false;
    assertSameOrigin(req, res, true);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.statusCode = 204;
    res.end();
    return true;
}

// غلاف موحّد لمعالجة الأخطاء
function withHandler(fn) {
    return async function handler(req, res) {
        try {
            await fn(req, res);
        } catch (err) {
            if (res.writableEnded) return;
            if (err instanceof HttpError) {
                sendJson(res, err.status, { success: false, message: err.message, code: err.code || undefined });
                return;
            }
            console.error('[newsletter-api]', err && err.stack ? err.stack : err);
            sendJson(res, 500, { success: false, message: 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً.' });
        }
    };
}

module.exports = {
    HttpError,
    sendJson,
    sendText,
    allowMethods,
    getSearchParams,
    readJson,
    assertSameOrigin,
    handlePreflight,
    getAllowedOrigins,
    withHandler
};
