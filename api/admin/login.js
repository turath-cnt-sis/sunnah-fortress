'use strict';

const { getAdminConfig, checkPassword, createSessionToken, buildSessionCookie, SESSION_TTL_MS } = require('../_lib/auth');
const { allowMethods, readJson, assertSameOrigin, HttpError, sendJson, withHandler } = require('../_lib/http');

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// POST /api/admin/login — تسجيل دخول المشرف
module.exports = withHandler(async (req, res) => {
    allowMethods(req, res, ['POST']);
    assertSameOrigin(req);

    const { configured } = getAdminConfig();
    if (!configured) {
        throw new HttpError(503, 'لوحة التحكم غير مهيأة على الخادم بعد.', 'not_configured');
    }

    const body = await readJson(req, 4 * 1024);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!password) {
        throw new HttpError(400, 'يرجى إدخال كلمة المرور.');
    }

    const result = checkPassword(password);
    if (!result.ok) {
        await delay(400);
        throw new HttpError(401, 'كلمة المرور غير صحيحة.');
    }

    const token = createSessionToken(SESSION_TTL_MS);
    if (!token) {
        throw new HttpError(503, 'لوحة التحكم غير مهيأة على الخادم بعد.', 'not_configured');
    }

    sendJson(res, 200, {
        success: true,
        message: 'تم تسجيل الدخول بنجاح.',
        expiresInHours: Math.round(SESSION_TTL_MS / 3600000)
    }, {
        'Set-Cookie': buildSessionCookie(req, token, Math.floor(SESSION_TTL_MS / 1000))
    });
});
