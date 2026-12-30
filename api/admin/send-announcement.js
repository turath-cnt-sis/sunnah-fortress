'use strict';

const { requireAdmin } = require('../_lib/auth');
const { allowMethods, assertSameOrigin, readJson, sendJson, HttpError, withHandler } = require('../_lib/http');
const mailer = require('../_lib/mailer');

// POST /api/admin/send-announcement — إرسال إعلان تحديث التطبيق 1.2 عبر Brevo إلى المشتركين النشطين
// يتطلب جلسة المشرف، ويُشترط إرسال { "confirm": true } لتجنب الإرسال العرضي.
module.exports = withHandler(async (req, res) => {
    allowMethods(req, res, ['POST']);
    assertSameOrigin(req);
    requireAdmin(req);

    const body = await readJson(req);
    if (body.confirm !== true) {
        throw new HttpError(400, 'يرجى تأكيد الإرسال أولاً.');
    }

    const result = await mailer.sendAnnouncement();

    sendJson(res, 200, {
        success: true,
        message: 'تم إرسال إعلان التحديث إلى ' + result.sent + ' مشتركاً.',
        total: result.total,
        sent: result.sent,
        failedCount: result.failedCount,
        failed: result.failed
    });
});
