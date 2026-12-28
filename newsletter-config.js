// إعداد وجهة طلبات النشرة العلمية (Vercel Functions + Supabase)
// الموقع منشور على GitHub Pages (استضافة ثابتة لا تشغّل الخادم) وعلى Vercel معاً؛
// لذلك تُوجَّه طلبات النشرة من GitHub Pages إلى خدمة Vercel، بينما يستخدمها Vercel من نفس الأصل.
(function () {
    'use strict';

    var SERVICE_ORIGIN = 'https://sunnah-fortress.vercel.app';

    function isGitHubPages() {
        return /\.github\.io$/i.test(window.location.hostname);
    }

    function apiUrl(path) {
        var cleanPath = String(path || '');
        if (cleanPath.charAt(0) !== '/') cleanPath = '/' + cleanPath;
        return isGitHubPages() ? SERVICE_ORIGIN + cleanPath : cleanPath;
    }

    window.SunnahNewsletter = {
        serviceOrigin: SERVICE_ORIGIN,
        apiUrl: apiUrl
    };
})();
