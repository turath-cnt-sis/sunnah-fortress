'use strict';

const { requireAdmin } = require('../_lib/auth');
const { allowMethods, assertSameOrigin, getSearchParams, sendJson, sendText, HttpError, withHandler } = require('../_lib/http');
const store = require('../_lib/store');

// GET    /api/admin/subscribers            — قائمة المشتركين + الإحصائيات
// GET    /api/admin/subscribers?format=csv — تصدير CSV
// DELETE /api/admin/subscribers?id=...     — حذف مشترك
module.exports = withHandler(async (req, res) => {
    allowMethods(req, res, ['GET', 'DELETE']);
    requireAdmin(req);

    if (req.method === 'GET') {
        const params = getSearchParams(req);

        if (params.get('format') === 'csv') {
            const rows = await store.listAllForCsv();
            const csv = store.buildCsv(rows);
            const datePart = new Date().toISOString().slice(0, 10);
            sendText(res, 200, csv, 'text/csv; charset=utf-8', {
                'Content-Disposition': 'attachment; filename="newsletter-subscribers-' + datePart + '.csv"'
            });
            return;
        }

        const [list, stats] = await Promise.all([
            store.listSubscribers({
                search: params.get('q') || '',
                status: params.get('status') || '',
                page: params.get('page'),
                pageSize: params.get('pageSize')
            }),
            store.getStats()
        ]);

        sendJson(res, 200, {
            success: true,
            subscribers: list.rows,
            total: list.total,
            page: list.page,
            pageSize: list.pageSize,
            stats
        });
        return;
    }

    // DELETE
    assertSameOrigin(req);
    const params = getSearchParams(req);
    const id = params.get('id') || '';
    const deleted = await store.deleteSubscriber(id);
    if (!deleted) {
        throw new HttpError(404, 'المشترك غير موجود أو تم حذفه مسبقاً.');
    }
    sendJson(res, 200, { success: true, message: 'تم حذف المشترك.' });
});
