/*!
 * ui-motion.js — «حِصن موشن»: طبقة الحركة والتفاعل لواجهة منصة حصن السنة.
 * خفيفة، بلا اعتماديات React، وتُكمل المكتبات المستضافة محليًا:
 *   - BezierEasing (vendor/bezier-easing.min.js): تنعيم التمرير البرمجي.
 *   - NumberFlow (vendor/number-flow.js): تدحرج الأرقام (عدادات، إحصاءات، نتائج بحث).
 * أنماط مستوحاة من: Magic UI (blur-fade / number-ticker / border-beam / glare-hover)،
 * React Bits (BlurText / ScrollReveal / SpotlightCard / ShinyText)،
 * Animate UI (accordion / dialog / tabs)، Liquid Glass (الأسطح الزجاجية)،
 * dnd-kit / Affect UI (تغذية راجعة للضغط والرفع) — مع احترام prefers-reduced-motion.
 */
(function () {
    'use strict';

    var doc = document;
    var root = doc.documentElement;
    root.classList.add('m-js');

    var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reduce = !!(mqReduce && mqReduce.matches);
    var finePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

    var EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
    var EASE_IN = 'cubic-bezier(0.55, 0, 0.9, 0.45)';

    // BezierEasing (vendored) → منحنى التنعيم للتمرير البرمجي
    var BezierFactory = (typeof BezierEasing === 'function') ? BezierEasing : (BezierEasing && BezierEasing.default);
    var scrollEase = BezierFactory ? BezierFactory(0.22, 1, 0.36, 1) : function (t) { return 1 - Math.pow(1 - t, 5); };

    var initialized = false;
    var pendingPage = null;
    var heroIntroPlayed = false;

    /* ------------------------------------------------------------------ *
     * 1) تمرير برمجي ناعم بمنحنى BezierEasing
     * ------------------------------------------------------------------ */
    var scrollAnim = null;

    function cancelScrollAnim() {
        if (!scrollAnim) return;
        if (scrollAnim.raf) cancelAnimationFrame(scrollAnim.raf);
        scrollAnim = null;
    }

    function scrollToY(top) {
        var target = Math.max(0, Math.round(Number(top) || 0));
        var start = window.pageYOffset || root.scrollTop || 0;
        var dist = target - start;
        if (reduce || Math.abs(dist) < 4) {
            window.scrollTo(0, target);
            return;
        }
        cancelScrollAnim();
        var duration = Math.min(820, Math.max(380, Math.abs(dist) * 0.5 + 260));
        var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
        var state = { raf: 0 };
        function step(now) {
            if (scrollAnim !== state) return;
            var elapsed = ((window.performance && performance.now) ? now : Date.now()) - t0;
            var p = Math.min(1, elapsed / duration);
            window.scrollTo(0, start + dist * scrollEase(p));
            if (p < 1) state.raf = requestAnimationFrame(step);
            else scrollAnim = null;
        }
        scrollAnim = state;
        state.raf = requestAnimationFrame(step);
    }

    /* ------------------------------------------------------------------ *
     * 2) أدوات مساعدة
     * ------------------------------------------------------------------ */
    function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
    function $all(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

    function isShown(el) {
        if (!el) return false;
        if (el.style && el.style.display === 'none') return false;
        try { return getComputedStyle(el).display !== 'none' && !!el.getClientRects().length; } catch (e) { return !!el.getClientRects().length; }
    }

    function hasFlow() {
        return !reduce && typeof window.NumberFlow !== 'undefined' && !!window.customElements;
    }

    function getAppData() {
        try { if (typeof appData !== 'undefined' && appData) return appData; } catch (e) {}
        return {};
    }

    function getVisibleStudyPage() {
        var pages = $all('.study-page');
        for (var i = 0; i < pages.length; i++) {
            if (isShown(pages[i])) return pages[i];
        }
        return null;
    }

    /* ------------------------------------------------------------------ *
     * 3) NumberFlow: عداد أرقام متدحرج (Magic UI number-ticker / React Bits CountUp)
     * ------------------------------------------------------------------ */
    function attachTicker(host, value) {
        value = Number(value) || 0;
        host.dataset.mTicked = '1';
        if (!hasFlow()) {
            host.textContent = String(value);
            return null;
        }
        host.textContent = '';
        var nf = doc.createElement('number-flow');
        nf.setAttribute('aria-hidden', 'true');
        nf.locales = 'en-US';
        nf.format = { maximumFractionDigits: 0, useGrouping: false };
        nf.style.font = 'inherit';
        nf.style.color = 'inherit';
        nf.style.lineHeight = 'inherit';
        nf.style.display = 'inline-block';
        nf.style.verticalAlign = 'baseline';
        var sr = doc.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = String(value);
        host.appendChild(nf);
        host.appendChild(sr);
        try { nf.update(0); } catch (e) {}
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                try { nf.update(value); } catch (e) {}
            });
        });
        return nf;
    }

    // يلفّ أول رقم في العقدة النصية داخل عنصر span.m-count ويعيده (أو null)
    function wrapLeadingNumber(el) {
        if (!el) return null;
        for (var node = el.firstChild; node; node = node.nextSibling) {
            if (node.nodeType !== 3) continue;
            var m = node.nodeValue.match(/^(\s*)(\d[\d,]*)([\s\S]*)$/);
            if (!m) continue;
            var value = parseInt(m[2].replace(/,/g, ''), 10);
            if (!isFinite(value)) continue;
            var host = doc.createElement('span');
            host.className = 'm-count';
            host._mValue = value;
            var parent = node.parentNode;
            parent.insertBefore(doc.createTextNode(m[1]), node);
            parent.insertBefore(host, node);
            parent.insertBefore(doc.createTextNode(m[3]), node);
            parent.removeChild(node);
            return host;
        }
        return null;
    }

    function initHeroStats() {
        var wrap = doc.getElementById('hero-stats');
        if (!wrap) return;
        var data = getAppData();
        var counts = {
            doubts: Array.isArray(data.doubts) ? data.doubts.length : null,
            library: Array.isArray(data.library) ? data.library.length : null,
            videos: Array.isArray(data.videos) ? data.videos.length : null,
            playlists: Array.isArray(data.playlists) ? data.playlists.length : null
        };
        $all('[data-hero-stat]', wrap).forEach(function (el) {
            var key = el.getAttribute('data-hero-stat');
            var fallback = parseInt(el.getAttribute('data-value') || el.textContent.replace(/[^\d]/g, ''), 10) || 0;
            var val = (counts[key] != null) ? counts[key] : fallback;
            el.dataset.mValue = String(val);
            if (!el.dataset.mTicked) el.textContent = String(val);
        });
    }

    function playHeroStats() {
        if (!hasFlow()) return;
        var wrap = doc.getElementById('hero-stats');
        if (!wrap) return;
        var i = 0;
        $all('[data-hero-stat]', wrap).forEach(function (el) {
            if (el.dataset.mTicked) return;
            var val = parseInt(el.dataset.mValue || '0', 10) || 0;
            var delay = 420 + (i++) * 110;
            setTimeout(function () {
                if (!el.dataset.mTicked) attachTicker(el, val);
            }, delay);
        });
    }

    function countStudyMeta(pageEl) {
        if (!pageEl || !hasFlow()) return;
        $all('.study-meta li', pageEl).forEach(function (li, i) {
            if (li.dataset.mMetaTicked) return;
            li.dataset.mMetaTicked = '1';
            var host = wrapLeadingNumber(li);
            if (!host) return;
            setTimeout(function () {
                if (!host.dataset.mTicked) attachTicker(host, host._mValue);
            }, 420 + i * 90);
        });
    }

    function enhanceSearchResults(modal) {
        if (!modal || modal.id !== 'search-modal' || !hasFlow()) return;
        var countEl = $('.search-count', modal);
        if (!countEl || countEl.dataset.mTicked) return;
        var host = wrapLeadingNumber(countEl);
        if (host) attachTicker(host, host._mValue);
    }

    /* ------------------------------------------------------------------ *
     * 4) تقسيم العناوين إلى كلمات + حركة دخول متتالية (BlurText / SplitText)
     * ------------------------------------------------------------------ */
    function splitWords(el) {
        if (!el || reduce || el.dataset.mSplit) return false;
        var text = (el.textContent || '').trim();
        if (!text) return false;
        var words = text.split(/\s+/);
        if (words.length < 2) return false;
        el.dataset.mSplit = '1';
        el.setAttribute('aria-label', text);
        var frag = doc.createDocumentFragment();
        words.forEach(function (w, i) {
            if (i) frag.appendChild(doc.createTextNode(' '));
            var outer = doc.createElement('span');
            outer.className = 'm-word';
            outer.setAttribute('aria-hidden', 'true');
            var inner = doc.createElement('span');
            inner.className = 'm-word-in';
            inner.textContent = w;
            outer.appendChild(inner);
            frag.appendChild(outer);
        });
        el.textContent = '';
        el.appendChild(frag);
        return true;
    }

    function animateWords(el, opts) {
        if (!el || reduce) return;
        opts = opts || {};
        var words = $all('.m-word-in', el);
        if (!words.length) return;
        var delay = opts.delay || 0;
        var stagger = opts.stagger || 60;
        var duration = opts.duration || 760;
        words.forEach(function (w, i) {
            try {
                w.animate([
                    { opacity: 0, transform: 'translate3d(0, 0.48em, 0) scale(.97)', filter: 'blur(7px)' },
                    { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', filter: 'blur(0px)' }
                ], { duration: duration, delay: delay + i * stagger, easing: EASE_OUT, fill: 'backwards' });
            } catch (e) {}
        });
    }

    function introHero() {
        var hero = doc.getElementById('hero');
        if (!hero || !isShown(hero)) return;
        if (heroIntroPlayed) return;
        heroIntroPlayed = true;
        if (reduce) return;
        var h2 = $('.hero-text h2', hero);
        if (h2) {
            splitWords(h2);
            animateWords(h2, { delay: 70, stagger: 74, duration: 840 });
        }
        var parts = ['.hero-text p', '.hero-btns', '.hero-stats', '.hero-image'];
        parts.forEach(function (sel, i) {
            var el = $(sel, hero);
            if (!el) return;
            try {
                el.animate([
                    { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
                    { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                ], { duration: 640, delay: 200 + i * 85, easing: EASE_OUT, fill: 'backwards' });
            } catch (e) {}
        });
    }

    function animateStudyHero(pageEl) {
        if (!pageEl || reduce) return;
        var hero = $('.study-hero', pageEl);
        if (!hero) return;
        var h1 = $('h1', hero);
        if (h1) {
            splitWords(h1);
            animateWords(h1, { delay: 80, stagger: 70, duration: 760 });
        }
        ['.study-kicker', '.study-lead', '.study-meta', '.reading-controls'].forEach(function (sel, i) {
            var el = $(sel, hero);
            if (!el) return;
            try {
                el.animate([
                    { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
                    { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                ], { duration: 560, delay: 120 + i * 70, easing: EASE_OUT, fill: 'backwards' });
            } catch (e) {}
        });
    }

    /* ------------------------------------------------------------------ *
     * 5) الكشف عند التمرير: Scroll reveal + blur-fade (Magic UI / React Bits)
     * ------------------------------------------------------------------ */
    var REVEAL_SELECTOR = [
        '.section-header', '.concept-card', '.axis-card', '.doubt-card', '.lib-card',
        '.media-hub', '.library-subhead', '.worship-card', '.tools-grid .bahith-card',
        '.offer-card', '.sidebar-block', '.study-sidebar',
        '.study-content .section > h2', '.study-content .rule-card',
        '.study-content .ist-book-card', '.study-content .ssite-card', '.study-content .table-wrap'
    ].join(', ');
    var BLUR_SELECTOR = '.section-header, .study-content .section > h2';

    var io = null;
    var pendingReveal = [];
    var revealRaf = 0;

    function revealNow(el, delay) {
        if (!el || !el.isConnected) return;
        if (io) { try { io.unobserve(el); } catch (e) {} }
        el.classList.remove('m-reveal', 'm-reveal--blur');
        if (reduce) return;
        var blur = false;
        try { blur = el.matches(BLUR_SELECTOR); } catch (e) {}
        var frames = blur
            ? [{ opacity: 0, transform: 'translate3d(0, 16px, 0)', filter: 'blur(6px)' },
               { opacity: 1, transform: 'translate3d(0, 0, 0)', filter: 'blur(0px)' }]
            : [{ opacity: 0, transform: 'translate3d(0, 18px, 0)' },
               { opacity: 1, transform: 'translate3d(0, 0, 0)' }];
        try {
            var anim = el.animate(frames, {
                duration: blur ? 640 : 600,
                delay: delay || 0,
                easing: EASE_OUT,
                fill: 'backwards'
            });
            anim.onfinish = function () { try { anim.cancel(); } catch (e) {} };
        } catch (e) {}
    }

    function flushReveal() {
        revealRaf = 0;
        var list = pendingReveal.splice(0);
        list.sort(function (a, b) { return (a.top || 0) - (b.top || 0); });
        list.forEach(function (item, i) {
            revealNow(item.el, Math.min(i, 7) * 55);
        });
    }

    function setupRevealObserver() {
        if (reduce || !('IntersectionObserver' in window)) return;
        io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                pendingReveal.push({ el: entry.target, top: entry.boundingClientRect ? entry.boundingClientRect.top : 0 });
            });
            if (pendingReveal.length && !revealRaf) revealRaf = requestAnimationFrame(flushReveal);
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    }

    function scanReveals(scope, animateInView) {
        if (reduce || !io) return;
        scope = scope || doc;
        var nodes;
        try { nodes = $all(REVEAL_SELECTOR, scope); } catch (e) { return; }
        var vh = window.innerHeight || root.clientHeight || 800;
        var autoIdx = 0;
        nodes.forEach(function (el) {
            if (el.dataset.mRevealState) return;
            if (el.closest && el.closest('.modal')) return;
            if (!el.getClientRects().length) return; // hidden container: rescan when shown
            var rect = el.getBoundingClientRect();
            el.dataset.mRevealState = '1';
            if (rect.top < vh * 0.9 && rect.bottom > 0) {
                if (animateInView) {
                    el.classList.add('m-reveal');
                    el.classList.add('m-reveal--blur');
                    if (!el.matches(BLUR_SELECTOR)) el.classList.remove('m-reveal--blur');
                    var d = Math.min(autoIdx++, 7) * 55;
                    requestAnimationFrame(function () { revealNow(el, d); });
                }
                return;
            }
            if (rect.bottom <= 0) return;
            el.classList.add('m-reveal');
            if (el.matches(BLUR_SELECTOR)) el.classList.add('m-reveal--blur');
            io.observe(el);
        });
    }

    /* ------------------------------------------------------------------ *
     * 6) النوافذ المنبثقة: دخول وخروج (Animate UI dialog)
     * ------------------------------------------------------------------ */
    function openModal(modal) {
        if (!modal) return;
        if (modal._mCloseTimer) { clearTimeout(modal._mCloseTimer); modal._mCloseTimer = 0; }
        modal.classList.remove('is-closing');
        modal.style.display = 'flex';
        void modal.offsetWidth;
        modal.classList.add('is-open');
        if (modal.id === 'search-modal') enhanceSearchResults(modal);
    }

    function closeModal(modal, opts) {
        if (!modal) return;
        opts = opts || {};
        var finish = function () {
            if (modal._mCloseTimer) { clearTimeout(modal._mCloseTimer); modal._mCloseTimer = 0; }
            modal.classList.remove('is-open', 'is-closing');
            modal.style.display = 'none';
            if (typeof opts.onClose === 'function') { try { opts.onClose(); } catch (e) {} }
        };
        if (opts.instant || reduce || !modal.classList.contains('is-open')) { finish(); return; }
        if (modal.classList.contains('is-closing')) return;
        modal.classList.remove('is-open');
        modal.classList.add('is-closing');
        modal._mCloseTimer = setTimeout(finish, 190);
    }

    /* ------------------------------------------------------------------ *
     * 7) الأكورديون: ارتفاع متحرك (Animate UI accordion)
     * ------------------------------------------------------------------ */
    function toggleAccordion(btn) {
        if (!btn) return;
        var panel = btn.nextElementSibling;
        var open = !btn.classList.contains('active');
        btn.classList.toggle('active', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!panel) return;

        if (panel._mAnim) {
            var prev = panel._mAnim;
            panel._mAnim = null;
            prev.onfinish = null;
            try { prev.cancel(); } catch (e) {}
            panel.style.height = '';
            panel.style.overflow = '';
        }
        if (reduce) {
            panel.style.display = open ? 'block' : 'none';
            return;
        }
        if (open) {
            panel.style.display = 'block';
            panel.style.overflow = 'hidden';
            var h = panel.scrollHeight;
            panel.style.height = '0px';
            var anim = panel.animate([
                { height: '0px', opacity: 0, transform: 'translate3d(0, -6px, 0)' },
                { height: h + 'px', opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ], { duration: 420, easing: EASE_OUT });
            panel._mAnim = anim;
            anim.onfinish = function () {
                if (panel._mAnim === anim) panel._mAnim = null;
                panel.style.height = '';
                panel.style.overflow = '';
            };
        } else {
            if (panel.style.display === 'none') return;
            var hc = panel.scrollHeight;
            panel.style.overflow = 'hidden';
            var animC = panel.animate([
                { height: hc + 'px', opacity: 1 },
                { height: '0px', opacity: 0 }
            ], { duration: 280, easing: EASE_IN });
            panel._mAnim = animC;
            animC.onfinish = function () {
                if (panel._mAnim !== animC) return;
                panel._mAnim = null;
                panel.style.display = 'none';
                panel.style.height = '';
                panel.style.overflow = '';
            };
        }
    }

    /* ------------------------------------------------------------------ *
     * 8) مؤشرات: التنقل، تبويبات الوسائط، شريط تقدم القراءة
     * ------------------------------------------------------------------ */
    function ensureChrome() {
        var nav = $('.sticky-nav');
        if (nav && !doc.getElementById('m-reading-progress')) {
            var p = doc.createElement('div');
            p.id = 'm-reading-progress';
            p.className = 'm-reading-progress';
            p.setAttribute('aria-hidden', 'true');
            p.appendChild(doc.createElement('span'));
            nav.appendChild(p);
        }
        ensureNavIndicator();
    }

    function ensureNavIndicator() {
        var nav = $('.nav-links');
        if (!nav) return null;
        var ind = $('.m-nav-indicator', nav);
        if (!ind) {
            ind = doc.createElement('span');
            ind.className = 'm-nav-indicator';
            ind.setAttribute('aria-hidden', 'true');
            nav.appendChild(ind);
            nav.classList.add('has-indicator');
        }
        return ind;
    }

    function syncNav() {
        var nav = $('.nav-links');
        var ind = ensureNavIndicator();
        if (!nav || !ind) return;
        var active = $('a.active', nav);
        if (!active || !active.offsetWidth) { ind.style.opacity = '0'; return; }
        if (active.classList.contains('special-link')) { ind.style.opacity = '0'; return; }
        var w = Math.max(12, active.offsetWidth - 36);
        var x = active.offsetLeft + 18;
        if (!nav.dataset.mIndReady) {
            ind.style.transition = 'none';
            ind.style.width = w + 'px';
            ind.style.transform = 'translate3d(' + x + 'px,0,0)';
            ind.style.opacity = '1';
            void ind.offsetWidth;
            requestAnimationFrame(function () {
                ind.style.transition = '';
                nav.dataset.mIndReady = '1';
            });
        } else {
            ind.style.opacity = '1';
            ind.style.width = w + 'px';
            ind.style.transform = 'translate3d(' + x + 'px,0,0)';
        }
    }

    function ensureTabThumb(hub) {
        var tabs = hub ? $('.media-tabs', hub) : null;
        if (!tabs) return null;
        var thumb = $('.m-tab-thumb', tabs);
        if (!thumb) {
            thumb = doc.createElement('span');
            thumb.className = 'm-tab-thumb';
            thumb.setAttribute('aria-hidden', 'true');
            tabs.insertBefore(thumb, tabs.firstChild);
        }
        return thumb;
    }

    function syncTabs(hub) {
        hub = hub || doc.getElementById('media-hub');
        if (!hub || !isShown(hub)) return;
        var tabs = $('.media-tabs', hub);
        if (!tabs) return;
        var active = $('.media-tab.is-active', tabs);
        if (!active) return;
        var thumb = ensureTabThumb(hub);
        var w = active.offsetWidth;
        if (!thumb || !w) return;
        var x = active.offsetLeft;
        if (!tabs.dataset.mThumbReady) {
            thumb.style.transition = 'none';
            thumb.style.width = w + 'px';
            thumb.style.transform = 'translate3d(' + x + 'px,0,0)';
            thumb.style.opacity = '1';
            tabs.classList.add('has-thumb');
            void thumb.offsetWidth;
            requestAnimationFrame(function () {
                thumb.style.transition = '';
                tabs.dataset.mThumbReady = '1';
            });
        } else {
            thumb.style.width = w + 'px';
            thumb.style.transform = 'translate3d(' + x + 'px,0,0)';
            thumb.style.opacity = '';
            tabs.classList.add('has-thumb');
        }
    }

    function animateTabPanel(panel) {
        if (!panel || reduce) return;
        try {
            panel.animate([
                { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ], { duration: 380, easing: EASE_OUT });
        } catch (e) {}
    }

    function updateProgress() {
        var nav = $('.sticky-nav');
        var prog = doc.getElementById('m-reading-progress');
        var study = getVisibleStudyPage();
        if (nav) nav.classList.toggle('is-study', !!study);
        if (!prog) return;
        var fill = prog.firstElementChild;
        if (!fill) return;
        if (!study) { fill.style.transform = 'scaleX(0)'; return; }
        var rect = study.getBoundingClientRect();
        var y = window.pageYOffset || root.scrollTop || 0;
        var top = rect.top + y;
        var start = top - 70;
        var end = top + study.offsetHeight - window.innerHeight;
        var ratio = end > start ? (y - start) / (end - start) : 0;
        ratio = Math.max(0, Math.min(1, ratio));
        fill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }

    var scrollTicking = false;
    function onScroll() {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(function () {
            scrollTicking = false;
            var y = window.pageYOffset || root.scrollTop || 0;
            var nav = $('.sticky-nav');
            if (nav) nav.classList.toggle('is-scrolled', y > 8);
            updateProgress();
        });
    }

    /* ------------------------------------------------------------------ *
     * 9) الإضاءة المتتبعة للمؤشر (React Bits SpotlightCard / Magic UI Glare)
     * ------------------------------------------------------------------ */
    var SPOT_SELECTOR = '.concept-card, .axis-card, .doubt-card, .lib-card, .tools-grid .bahith-card, .offer-card, .worship-card';
    var spotRaf = 0;
    var spotEl = null;
    var spotEvent = null;

    function onPointerMove(e) {
        if (!finePointer || reduce || e.pointerType === 'touch') return;
        var card = e.target && e.target.closest ? e.target.closest(SPOT_SELECTOR) : null;
        if (!card) return;
        spotEl = card;
        spotEvent = e;
        if (spotRaf) return;
        spotRaf = requestAnimationFrame(function () {
            spotRaf = 0;
            var el = spotEl;
            var ev = spotEvent;
            if (!el || !ev) return;
            var r = el.getBoundingClientRect();
            if (!r.width || !r.height) return;
            if (!el.classList.contains('m-spotlight')) el.classList.add('m-spotlight');
            el.style.setProperty('--m-x', (((ev.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
            el.style.setProperty('--m-y', (((ev.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
        });
    }

    /* ------------------------------------------------------------------ *
     * 10) انتقال الصفحات + التهيئة
     * ------------------------------------------------------------------ */
    function onPageChange(pageId) {
        if (!initialized) { pendingPage = pageId; return; }
        syncNav();
        updateProgress();
        syncTabs();
        var pageEl = pageId ? doc.getElementById(pageId + '-page') : null;
        if (pageEl && isShown(pageEl)) {
            var isStudy = pageEl.classList.contains('study-page');
            requestAnimationFrame(function () {
                scanReveals(pageEl, true);
                if (isStudy) {
                    animateStudyHero(pageEl);
                    countStudyMeta(pageEl);
                }
                updateProgress();
            });
            return;
        }
        if (pageId === 'home' || pageId === 'library' || pageId === 'bahith' || pageId === 'offer' || pageId === 'hero' || !pageId) {
            var hero = doc.getElementById('hero');
            if (hero && isShown(hero)) {
                introHero();
                playHeroStats();
            }
            requestAnimationFrame(function () {
                scanReveals(doc, false);
                syncTabs();
                updateProgress();
            });
        }
    }

    function refresh() {
        scanReveals(doc, false);
        syncNav();
        syncTabs();
        updateProgress();
    }

    function init() {
        if (initialized) return;
        initialized = true;
        ensureChrome();
        setupRevealObserver();
        initHeroStats();

        if (mqReduce && mqReduce.addEventListener) {
            mqReduce.addEventListener('change', function (e) {
                reduce = !!e.matches;
                if (reduce) {
                    $all('.m-reveal').forEach(function (el) { el.classList.remove('m-reveal', 'm-reveal--blur'); });
                    cancelScrollAnim();
                }
            });
        }

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () {
            requestAnimationFrame(function () { syncNav(); syncTabs(); updateProgress(); });
        }, { passive: true });
        ['wheel', 'touchstart'].forEach(function (ev) {
            window.addEventListener(ev, cancelScrollAnim, { passive: true });
        });
        window.addEventListener('keydown', function (e) {
            if (scrollAnim && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) !== -1) cancelScrollAnim();
        }, { passive: true });
        window.addEventListener('beforeprint', function () {
            $all('.m-reveal').forEach(function (el) { el.classList.remove('m-reveal', 'm-reveal--blur'); });
        });

        if (finePointer) doc.addEventListener('pointermove', onPointerMove, { passive: true });

        var themeBtn = doc.getElementById('theme-toggle');
        if (themeBtn) {
            themeBtn.addEventListener('click', function () {
                themeBtn.classList.remove('is-toggling');
                void themeBtn.offsetWidth;
                themeBtn.classList.add('is-toggling');
                setTimeout(function () { themeBtn.classList.remove('is-toggling'); }, 600);
            });
        }

        var hero = doc.getElementById('hero');
        if (hero && isShown(hero)) {
            introHero();
            playHeroStats();
        }
        scanReveals(doc, false);
        var study = getVisibleStudyPage();
        if (study) {
            animateStudyHero(study);
            countStudyMeta(study);
        }
        syncNav();
        syncTabs();
        updateProgress();
        onScroll();
        if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
            doc.fonts.ready.then(function () { syncNav(); syncTabs(); }).catch(function () {});
        }
        // في حال استُدعي showPage قبل اكتمال التهيئة (مثل فتح رابط مرساة مباشرة)
        if (pendingPage) {
            var ppEl = doc.getElementById(pendingPage + '-page');
            if (ppEl && isShown(ppEl)) {
                scanReveals(ppEl, true);
                updateProgress();
            }
            pendingPage = null;
        }
    }

    // واجهة برمجية لبقية ملفات الموقع
    window.HisnMotion = {
        scrollTo: scrollToY,
        onPageChange: onPageChange,
        openModal: openModal,
        closeModal: closeModal,
        toggleAccordion: toggleAccordion,
        syncTabs: syncTabs,
        animateTabPanel: animateTabPanel,
        syncNav: syncNav,
        refresh: refresh
    };

    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
    else init();
})();
