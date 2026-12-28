'use strict';

const { clearSessionCookie } = require('../_lib/auth');
const { allowMethods, assertSameOrigin, sendJson, withHandler } = require('../_lib/http');

// POST /api/admin/logout — إنهاء جلسة المشرف
module.exports = withHandler(async (req, res) => {
    allowMethods(req, res, ['POST']);
    assertSameOrigin(req);

    sendJson(res, 200, {
        success: true,
        message: 'تم تسجيل الخروج.'
    }, {
        'Set-Cookie': clearSessionCookie(req)
    });
});
