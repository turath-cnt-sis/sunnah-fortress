'use strict';

const { getAdminConfig, isAuthenticated } = require('../_lib/auth');
const { allowMethods, sendJson, withHandler } = require('../_lib/http');

// GET /api/admin/session — حالة جلسة المشرف
module.exports = withHandler(async (req, res) => {
    allowMethods(req, res, ['GET']);

    const { configured } = getAdminConfig();
    sendJson(res, 200, {
        configured,
        authenticated: configured ? isAuthenticated(req) : false
    });
});
