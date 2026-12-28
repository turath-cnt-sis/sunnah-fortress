'use strict';

const { isUuid } = require('./_lib/config');
const { allowMethods, readJson, assertSameOrigin, handlePreflight, HttpError, sendJson, withHandler } = require('./_lib/http');
const store = require('./_lib/store');

// POST /api/unsubscribe — إلغاء الاشتراك عبر الرمز
module.exports = withHandler(async (req, res) => {
    if (handlePreflight(req, res)) return;
    allowMethods(req, res, ['POST']);
    assertSameOrigin(req, res, true);

    const body = await readJson(req, 4 * 1024);
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!isUuid(token)) {
        throw new HttpError(400, 'رابط إلغاء الاشتراك غير صالح.');
    }

    const result = await store.unsubscribeByToken(token);
    if (!result.success) {
        sendJson(res, 400, {
            success: false,
            message: result.message || 'رابط إلغاء الاشتراك غير صالح.'
        });
        return;
    }

    sendJson(res, 200, {
        success: true,
        alreadyUnsubscribed: Boolean(result.already_unsubscribed),
        message: result.message || 'تم إلغاء اشتراكك بنجاح.'
    });
});
