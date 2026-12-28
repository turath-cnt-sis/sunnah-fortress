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

// حماية بسيطة من CSRF: إن وُجد ترويسة Origin يجب أن تطابق نفس المضيف
function assertSameOrigin(req) {
    const origin = req.headers && req.headers.origin;
    if (!origin) return;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    let originHost = '';
    try {
        originHost = new URL(origin).host;
    } catch (e) {
        originHost = '';
    }
    if (!host || originHost !== host) {
        throw new HttpError(403, 'غير مسموح بهذا الطلب.');
    }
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
    withHandler
};
