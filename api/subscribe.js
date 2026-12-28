'use strict';

const { isValidEmail, normalizeEmail, sanitizeSource } = require('./_lib/config');
const { allowMethods, readJson, assertSameOrigin, handlePreflight, HttpError, sendJson, withHandler } = require('./_lib/http');
const store = require('./_lib/store');

// POST /api/subscribe — اشتراك زائر في النشرة العلمية
module.exports = withHandler(async (req, res) => {
    if (handlePreflight(req, res)) return;
    allowMethods(req, res, ['POST']);
    assertSameOrigin(req, res, true);

    const body = await readJson(req, 8 * 1024);

    // فخّ للروبوتات: الحقل المخفي يجب أن يبقى فارغاً
    if (typeof body.website === 'string' && body.website.trim() !== '') {
        sendJson(res, 200, { success: true, message: 'تم الاشتراك بنجاح.' });
        return;
    }

    const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
    if (!rawEmail) {
        throw new HttpError(400, 'يرجى إدخال بريدك الإلكتروني.');
    }
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
        throw new HttpError(400, 'يرجى إدخال بريد إلكتروني صحيح.');
    }

    const source = sanitizeSource(body.source);
    const result = await store.subscribe(email, source);

    if (!result.success) {
        sendJson(res, 200, {
            success: false,
            message: result.message || 'تعذّر إكمال الاشتراك، يرجى المحاولة لاحقاً.'
        });
        return;
    }

    sendJson(res, 200, {
        success: true,
        alreadySubscribed: Boolean(result.already_subscribed),
        message: result.message || 'تم الاشتراك بنجاح.'
    });
});
