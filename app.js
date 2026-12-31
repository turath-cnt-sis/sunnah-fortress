/**
 * app.js - Scholarly Content Single Page Application (SPA)
 * Redesigned for maximum reliability and clean navigation.
 */

// 1. Configuration & Constants
const PAGES = {
    HOME: 'home',
    CONCEPTS: 'concepts',
    AXES: 'axes',
    ISTISHRAQ: 'istishraq',
    HADATHA: 'hadatha',
    LIBRARY: 'library',
    BAHITH: 'bahith',
    OFFER: 'offer'
};

const PAGE_ELEMENTS = {
    'concepts': 'concepts-page',
    'axes': 'axes-page',
    'istishraq': 'istishraq-page',
    'hadatha': 'hadatha-page'
};

// 2.a Motion layer bridges (ui-motion.js) — with safe fallbacks if unavailable
function motionScrollTo(top) {
    if (window.HisnMotion && window.HisnMotion.scrollTo) {
        window.HisnMotion.scrollTo(top);
        return;
    }
    window.scrollTo({ top: top, behavior: 'smooth' });
}

function openModalEl(modal) {
    if (!modal) return;
    document.body.style.overflow = "hidden";
    if (window.HisnMotion && window.HisnMotion.openModal) {
        window.HisnMotion.openModal(modal);
        return;
    }
    modal.style.display = "flex";
}

function closeModalEl(modal, opts) {
    if (!modal) return;
    opts = opts || {};
    if (window.HisnMotion && window.HisnMotion.closeModal) {
        window.HisnMotion.closeModal(modal, opts);
    } else {
        modal.style.display = "none";
    }
    if (opts.restoreScroll !== false) document.body.style.overflow = "auto";
}

// 2. Navigation Core
window.showPage = function(pageId) {
    console.log("[Navigation] Target:", pageId);
    
    // Safety check for critical elements
    const hero = document.getElementById('hero');
    const main = document.getElementById('main-layout');
    if (!hero || !main) {
        console.error("[Navigation] Critical elements (hero/main) not found!");
        return;
    }

    // Hide all standalone scholarly pages
    Object.values(PAGE_ELEMENTS).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    // Navigation Logic
    const isHome = pageId === 'home' || pageId === 'hero' || !pageId;
    const footer = document.querySelector('footer');

    if (isHome) {
        if (hero) hero.style.display = 'block';
        if (main) main.style.display = 'block';
        if (footer) footer.style.display = 'block';
        window.scrollTo(0, 0);
        // Clean hash without trigger
        if(window.location.hash) history.pushState("", document.title, window.location.pathname + window.location.search);
    } 
    else if (PAGE_ELEMENTS[pageId]) {
        // Show Standalone Scholarly Page
        if (hero) hero.style.display = 'none';
        if (main) main.style.display = 'none';
        if (footer) footer.style.display = 'none';
        const targetPage = document.getElementById(PAGE_ELEMENTS[pageId]);
        if (targetPage) {
            targetPage.style.display = 'block';
            window.scrollTo(0, 0);
        }
        window.location.hash = pageId;
        if (window.__updateStudyTOC) setTimeout(window.__updateStudyTOC, 60);
    } 
    else {
        // Section within Home (Library, Bahith, Offer, etc.)
        if (hero) hero.style.display = 'block';
        if (main) main.style.display = 'block';
        if (footer) footer.style.display = 'block';
        const section = document.getElementById(pageId);
        if (section) {
            setTimeout(() => {
                const nav = document.querySelector('.sticky-nav');
                const offset = (nav ? nav.getBoundingClientRect().height : 60) + 16; // Sticky navigation + breathing room
                const bodyRect = document.body.getBoundingClientRect().top;
                const elementRect = section.getBoundingClientRect().top;
                const elementPosition = elementRect - bodyRect;
                const offsetPosition = elementPosition - offset;

                motionScrollTo(offsetPosition);
            }, 100);
        } else {
            console.warn("[Navigation] Section not found:", pageId);
            motionScrollTo(0);
        }
    }

    // Update Nav Active State
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.classList.remove('active');
        const href = link.getAttribute('href');
        if (href === '#' + pageId || (pageId === 'home' && href === '#hero')) {
            link.classList.add('active');
        }
    });

    // Motion layer: nav indicator, reading progress, reveals, content transitions
    if (window.HisnMotion && window.HisnMotion.onPageChange) {
        try { window.HisnMotion.onPageChange(pageId); } catch (e) {}
    }
};

// 2.b Media Hub (فيديوهات مختارة + قوائم تشغيل + بودكاست)
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

function formatCount(num) {
    const n = Number(num) || 0;
    if (n >= 1000000) return (Math.round(n / 100000) / 10).toString().replace(/\.0$/, '') + ' مليون';
    if (n >= 1000) return (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + ' ألف';
    return String(n);
}

const MediaHub = {
    activeTab: 'videos',
    activeTopic: 'all',
    activeVideoId: null,
    _tabApplied: false,

    // تطبيع بيانات المرئيات: استخراج معرّف يوتيوب من الرابط عند غياب الحقل id
    getVideos() {
        const raw = (typeof appData !== 'undefined' && Array.isArray(appData.videos)) ? appData.videos : [];
        return raw.map(v => {
            if (!v || typeof v !== 'object') return null;
            let id = String(v.id || '').split(/[&?]/)[0];
            if (!id && v.url) {
                const m = String(v.url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
                if (m) id = m[1];
            }
            if (!id) return null;
            return {
                ...v,
                id,
                title: v.title || 'فيديو',
                speaker: v.speaker || v.channel || '',
                topic: v.topic || '',
                url: v.url || `https://www.youtube.com/watch?v=${id}`
            };
        }).filter(Boolean);
    },

    init() {
        const hub = document.getElementById('media-hub');
        if (!hub) return;
        const videos = this.getVideos();
        const playlists = (typeof appData !== 'undefined' && Array.isArray(appData.playlists)) ? appData.playlists : [];
        const podcasts = (typeof appData !== 'undefined' && Array.isArray(appData.podcasts)) ? appData.podcasts : [];
        this.activeVideoId = videos.length ? videos[0].id : null;

        const videosPanel = document.getElementById('mpanel-videos');
        const playlistsPanel = document.getElementById('mpanel-playlists');
        const podcastsPanel = document.getElementById('mpanel-podcasts');
        if (videosPanel) videosPanel.innerHTML = videos.length ? this.videosShell() : '<p class="media-empty">لا توجد مرئيات مختارة بعد.</p>';
        if (playlistsPanel) playlistsPanel.innerHTML = this.playlistsMarkup(playlists);
        if (podcastsPanel) podcastsPanel.innerHTML = this.podcastsMarkup(podcasts);

        this.bind(hub);
        this.renderVideoGrid();
        this.updateFeature();
        this._tabApplied = true;
        this.applyTab(this.activeTab);
    },

    videosShell() {
        return `
            <div class="video-feature">
                <div class="video-stage" id="video-stage"></div>
                <div class="video-now" aria-live="polite">
                    <span class="video-topic" id="video-now-topic"></span>
                    <h3 id="video-now-title"></h3>
                    <p class="video-now-meta" id="video-now-meta"></p>
                    <a class="video-yt-link" id="video-now-link" href="#" target="_blank" rel="noopener">مشاهدة على يوتيوب <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
                </div>
            </div>
            <div class="video-filters" id="video-filters" role="group" aria-label="تصفية المرئيات حسب المحور"></div>
            <div class="video-grid" id="video-grid"></div>
        `;
    },

    facadeMarkup(videoId, title, duration, attrs, thumbName) {
        const id = escapeHtml(videoId);
        const quality = thumbName || 'maxresdefault';
        const thumbHi = `https://i.ytimg.com/vi/${id}/${quality}.jpg`;
        const thumbLo = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        return `
            <button type="button" class="video-facade" ${attrs || ''} aria-label="تشغيل الفيديو: ${escapeHtml(title)}">
                <img src="${thumbHi}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${thumbLo}';">
                <span class="video-facade-shade" aria-hidden="true"></span>
                <span class="video-big-play" aria-hidden="true"><i class="fas fa-play"></i></span>
                ${duration ? `<span class="video-duration">${escapeHtml(duration)}</span>` : ''}
            </button>
        `;
    },

    iframeMarkup(videoId, title) {
        const id = encodeURIComponent(videoId);
        return `<iframe class="video-iframe" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="${escapeHtml(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    },

    updateFeature() {
        const videos = this.getVideos();
        const video = videos.find(v => v.id === this.activeVideoId) || videos[0];
        const stage = document.getElementById('video-stage');
        if (!video || !stage) return;
        this.activeVideoId = video.id;
        stage.innerHTML = this.facadeMarkup(video.id, video.title, video.duration, `data-play-video="${escapeHtml(video.id)}"`, video.thumb);

        const topic = document.getElementById('video-now-topic');
        const title = document.getElementById('video-now-title');
        const meta = document.getElementById('video-now-meta');
        const link = document.getElementById('video-now-link');
        if (topic) topic.textContent = video.topic || '';
        if (title) title.textContent = video.title;
        if (meta) meta.textContent = `${video.speaker} · ${formatCount(video.views)} مشاهدة · ${formatCount(video.likes)} إعجاب`;
        if (link) link.href = video.url || `https://www.youtube.com/watch?v=${video.id}`;

        document.querySelectorAll('#video-grid [data-select-video]').forEach(btn => {
            const active = btn.getAttribute('data-select-video') === video.id;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    },

    renderVideoGrid() {
        const grid = document.getElementById('video-grid');
        if (!grid) return;
        const videos = this.getVideos();
        const filters = document.getElementById('video-filters');
        const topics = [...new Set(videos.map(v => v.topic).filter(Boolean))];
        if (this.activeTopic !== 'all' && !topics.includes(this.activeTopic)) this.activeTopic = 'all';

        if (filters) {
            filters.innerHTML = ['all', ...topics].map(topic => {
                const label = topic === 'all' ? 'الكل' : topic;
                const active = topic === this.activeTopic;
                return `<button type="button" class="video-filter${active ? ' is-active' : ''}" data-video-topic="${escapeHtml(topic)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(label)}</button>`;
            }).join('');
        }

        const shown = this.activeTopic === 'all' ? videos : videos.filter(v => v.topic === this.activeTopic);
        if (!shown.length) {
            grid.innerHTML = '<p class="media-empty">لا توجد مرئيات في هذا المحور.</p>';
            return;
        }
        grid.innerHTML = shown.map(video => {
            const active = video.id === this.activeVideoId;
            return `
                <article class="video-card">
                    <button type="button" class="video-card-btn${active ? ' is-active' : ''}" data-select-video="${escapeHtml(video.id)}" aria-pressed="${active ? 'true' : 'false'}" aria-label="عرض الفيديو في المشغّل: ${escapeHtml(video.title)}">
                        <span class="video-thumb">
                            <img src="https://i.ytimg.com/vi/${escapeHtml(video.id)}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">
                            <span class="video-duration">${escapeHtml(video.duration)}</span>
                            <span class="video-thumb-play" aria-hidden="true"><i class="fas fa-play"></i></span>
                        </span>
                        <span class="video-card-info">
                            <span class="video-topic">${escapeHtml(video.topic || '')}</span>
                            <span class="video-card-title">${escapeHtml(video.title)}</span>
                            <span class="video-meta">${escapeHtml(video.speaker)} · ${formatCount(video.views)} مشاهدة · ${formatCount(video.likes)} إعجاب</span>
                        </span>
                    </button>
                </article>
            `;
        }).join('');
    },

    playlistsMarkup(playlists) {
        if (!playlists.length) return '<p class="media-empty">لم تُضف قوائم تشغيل بعد.</p>';
        return `<div class="playlist-grid">${playlists.map(pl => {
            const f = pl.featured || {};
            const metaParts = [f.speaker, f.channel, f.duration].filter(Boolean).map(x => escapeHtml(x)).join(' · ');
            return `
                <article class="playlist-card">
                    <div class="playlist-stage" data-playlist-stage="${escapeHtml(pl.id)}">
                        ${f.videoId ? this.facadeMarkup(f.videoId, f.title || pl.title, f.duration, `data-playlist-play="${escapeHtml(pl.id)}"`, f.thumb) : ''}
                    </div>
                    <div class="playlist-info">
                        <span class="playlist-kicker"><i class="fas fa-list-ul" aria-hidden="true"></i> قائمة تشغيل</span>
                        <h3>${escapeHtml(pl.title)}</h3>
                        <p class="playlist-scholar">${escapeHtml(pl.scholar || '')}${pl.countLabel ? ` · ${escapeHtml(pl.countLabel)}` : ''}</p>
                        <div class="playlist-featured">
                            <span class="playlist-featured-label">الفيديو الافتتاحي</span>
                            <span class="playlist-featured-title">${escapeHtml(f.title || '')}</span>
                            <span class="video-meta">${metaParts}</span>
                        </div>
                        <a class="playlist-link" href="${escapeHtml(pl.playlistUrl)}" target="_blank" rel="noopener">فتح القائمة كاملة على يوتيوب <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
                    </div>
                </article>
            `;
        }).join('')}</div>`;
    },

    podcastsMarkup(podcasts) {
        if (!podcasts.length) {
            return `
                <div class="podcast-soon">
                    <span class="podcast-soon-icon" aria-hidden="true"><i class="fas fa-microphone-lines"></i></span>
                    <h3>البودكاست والصوتيات</h3>
                    <p>مكان مخصّص للمواد الصوتية والبثّ الصوتي المختار حول نقد الاستشراق والحداثة والسنة النبوية، وتُضاف روابطه قريبًا.</p>
                    <span class="podcast-badge">قريبًا</span>
                </div>
            `;
        }
        return `<div class="podcast-grid">${podcasts.map(p => `
            <article class="podcast-card">
                <h3>${escapeHtml(p.title)}</h3>
                ${p.desc ? `<p>${escapeHtml(p.desc)}</p>` : ''}
                <a class="playlist-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">استماع <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
            </article>
        `).join('')}</div>`;
    },

    applyTab(tabId) {
        const hub = document.getElementById('media-hub');
        if (!hub) return;
        hub.querySelectorAll('[role="tab"]').forEach(tab => {
            const selected = tab.getAttribute('data-media-tab') === tabId;
            tab.classList.toggle('is-active', selected);
            tab.setAttribute('aria-selected', selected ? 'true' : 'false');
            tab.tabIndex = selected ? 0 : -1;
        });
        hub.querySelectorAll('[role="tabpanel"]').forEach(panel => {
            const selected = panel.getAttribute('data-media-panel') === tabId;
            const wasHidden = panel.hidden;
            panel.hidden = !selected;
            panel.classList.toggle('is-active', selected);
            if (selected && wasHidden && window.HisnMotion && window.HisnMotion.animateTabPanel) {
                window.HisnMotion.animateTabPanel(panel);
            }
        });
        if (window.HisnMotion && window.HisnMotion.syncTabs) {
            window.HisnMotion.syncTabs(hub);
        }
    },

    setTab(tabId) {
        if (this._tabApplied && tabId === this.activeTab) return;
        if (this._tabApplied) this.resetMedia();
        this.activeTab = tabId;
        this._tabApplied = true;
        this.applyTab(tabId);
    },

    resetMedia() {
        const videosPanel = document.getElementById('mpanel-videos');
        if (videosPanel && videosPanel.querySelector('iframe')) this.updateFeature();
        document.querySelectorAll('[data-playlist-stage]').forEach(stage => {
            if (!stage.querySelector('iframe')) return;
            const pl = (appData.playlists || []).find(p => p.id === stage.getAttribute('data-playlist-stage'));
            if (pl && pl.featured && pl.featured.videoId) {
                stage.innerHTML = this.facadeMarkup(pl.featured.videoId, pl.featured.title || pl.title, pl.featured.duration, `data-playlist-play="${escapeHtml(pl.id)}"`, pl.featured.thumb);
            } else {
                stage.innerHTML = '';
            }
        });
    },

    selectVideo(videoId) {
        const videos = this.getVideos();
        const video = videos.find(v => v.id === videoId);
        if (!video) return;
        this.activeVideoId = video.id;
        this.updateFeature();
        const stage = document.getElementById('video-stage');
        if (stage) {
            const rect = stage.getBoundingClientRect();
            if (rect.top < 0 || rect.bottom > window.innerHeight) {
                const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
            }
        }
    },

    bind(hub) {
        hub.addEventListener('click', (e) => {
            const tab = e.target.closest('[data-media-tab]');
            if (tab) { this.setTab(tab.getAttribute('data-media-tab')); return; }

            const filter = e.target.closest('[data-video-topic]');
            if (filter) {
                const topic = filter.getAttribute('data-video-topic');
                if (topic !== this.activeTopic) { this.activeTopic = topic; this.renderVideoGrid(); }
                return;
            }

            const selectBtn = e.target.closest('[data-select-video]');
            if (selectBtn) { this.selectVideo(selectBtn.getAttribute('data-select-video')); return; }

            const playBtn = e.target.closest('[data-play-video]');
            if (playBtn) {
                const stage = document.getElementById('video-stage');
                const video = this.getVideos().find(v => v.id === this.activeVideoId);
                if (stage && video) stage.innerHTML = this.iframeMarkup(video.id, video.title);
                return;
            }

            const playlistPlay = e.target.closest('[data-playlist-play]');
            if (playlistPlay) {
                const stage = playlistPlay.closest('[data-playlist-stage]');
                const pl = (appData.playlists || []).find(p => p.id === playlistPlay.getAttribute('data-playlist-play'));
                if (stage && pl && pl.featured) stage.innerHTML = this.iframeMarkup(pl.featured.videoId, pl.featured.title || pl.title);
            }
        });

        hub.addEventListener('keydown', (e) => {
            const tab = e.target.closest('[role="tab"]');
            if (!tab) return;
            const tabs = Array.from(hub.querySelectorAll('[role="tab"]'));
            const idx = tabs.indexOf(tab);
            if (idx < 0) return;
            let next = null;
            if (e.key === 'ArrowLeft') next = (idx + 1) % tabs.length;           // RTL: التالي نحو اليسار
            else if (e.key === 'ArrowRight') next = (idx - 1 + tabs.length) % tabs.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = tabs.length - 1;
            if (next === null) return;
            e.preventDefault();
            const target = tabs[next];
            this.setTab(target.getAttribute('data-media-tab'));
            target.focus();
        });
    }
};

// تنقّل نتائج البحث إلى المرئيات/قوائم التشغيل داخل المكتبة
window.__goToVideo = function(videoId) {
    showPage('library');
    setTimeout(() => { try { MediaHub.selectVideo(videoId); } catch (e) {} }, 200);
};
window.__goToPlaylists = function() {
    showPage('library');
    setTimeout(() => {
        try { MediaHub.setTab('playlists'); } catch (e) {}
        const hub = document.getElementById('media-hub');
        if (hub) hub.scrollIntoView({ block: 'start' });
    }, 200);
};

// 2.c Worship helpers + Prayer Times (مواقيت الصلاة) + Quran Player (الاستماع للقرآن)
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function readStoredJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
}

function writeStoredJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

function tzDateParts(date, timeZone) {
    try {
        const fmt = new Intl.DateTimeFormat('en-GB', {
            timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
        });
        const parts = {};
        fmt.formatToParts(date).forEach(p => { if (p.type !== 'literal') parts[p.type] = p.value; });
        return parts;
    } catch (e) { return null; }
}

function tzOffsetMs(date, timeZone) {
    const p = tzDateParts(date, timeZone);
    if (!p) return 0;
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return asUTC - Math.floor(date.getTime() / 1000) * 1000;
}

function zonedTimeToUtc(isoDate, hhmm, timeZone) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const [hh, mm] = hhmm.split(':').map(Number);
    const utcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);
    const off1 = tzOffsetMs(new Date(utcGuess), timeZone);
    let ts = utcGuess - off1;
    const off2 = tzOffsetMs(new Date(ts), timeZone);
    if (off2 !== off1) ts = utcGuess - off2;
    return ts;
}

function dateInfoInTz(timeZone, date) {
    const p = tzDateParts(date || new Date(), timeZone) || tzDateParts(date || new Date(), 'UTC');
    return { iso: `${p.year}-${p.month}-${p.day}`, api: `${p.day}-${p.month}-${p.year}` };
}

function addDaysIso(isoDate, days) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    const pad = n => String(n).padStart(2, '0');
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function isoToApiDate(isoDate) {
    const [y, m, d] = isoDate.split('-');
    return `${d}-${m}-${y}`;
}

function apiDateToIso(apiDate) {
    const m = String(apiDate || '').match(/^(\d{2})-(\d{2})-(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function formatCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = n => String(n).padStart(2, '0');
    return `${p(h)}:${p(m)}:${p(s)}`;
}

const PrayerTimes = {
    SOURCE_KEY: 'sf_prayer_source_v1',
    CACHE_KEY: 'sf_prayer_cache_v1',
    DEFAULT_TZ: 'Africa/Algiers',
    PRAYER_DEFS: [
        { key: 'Fajr', name: 'الفجر', icon: 'fa-cloud-moon', prayer: true },
        { key: 'Sunrise', name: 'الشروق', icon: 'fa-sun', prayer: false },
        { key: 'Dhuhr', name: 'الظهر', icon: 'fa-sun', prayer: true },
        { key: 'Asr', name: 'العصر', icon: 'fa-cloud-sun', prayer: true },
        { key: 'Maghrib', name: 'المغرب', icon: 'fa-cloud-sun', prayer: true },
        { key: 'Isha', name: 'العشاء', icon: 'fa-moon', prayer: true }
    ],
    source: null,
    state: null,
    timer: null,
    seq: 0,
    busy: false,
    cached: false,
    cacheError: '',
    countdownTarget: null,
    expireAt: null,
    lastExpiryReload: 0,

    $(id) { return document.getElementById(id); },

    init() {
        const card = this.$('prayer-card');
        if (!card) return;
        const cities = Array.isArray(appData.prayerCities) ? appData.prayerCities : [];
        const select = this.$('prayer-city');
        if (select) {
            select.innerHTML = '<option value="">موقعي الحالي (تحديد تلقائي)</option>' +
                cities.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.ar)} — الجزائر</option>`).join('');
            select.addEventListener('change', () => {
                if (!select.value) { this.useGeolocation(); return; }
                this.state = null;
                this.setSource({ type: 'city', id: select.value });
                this.syncControls();
                this.load();
            });
        }
        const geoBtn = this.$('prayer-geo');
        if (geoBtn) geoBtn.addEventListener('click', () => this.useGeolocation());
        const output = this.$('prayer-output');
        if (output) output.addEventListener('click', (e) => {
            if (e.target.closest('[data-prayer-retry]')) this.load();
        });

        const saved = readStoredJson(this.SOURCE_KEY, null);
        let source = null;
        if (saved && saved.type === 'geo' && Number.isFinite(saved.lat) && Number.isFinite(saved.lng)) {
            source = { type: 'geo', lat: saved.lat, lng: saved.lng };
        } else if (saved && saved.type === 'city' && cities.some(c => c.id === saved.id)) {
            source = { type: 'city', id: saved.id };
        }
        if (!source) {
            const def = appData.prayerDefaultCity && cities.some(c => c.id === appData.prayerDefaultCity)
                ? appData.prayerDefaultCity
                : (cities[0] ? cities[0].id : 'constantine');
            source = { type: 'city', id: def };
        }
        this.setSource(source);
        this.syncControls();
        this.load();
        document.addEventListener('visibilitychange', () => { if (!document.hidden && this.state) this.tick(); });
    },

    setSource(source) {
        this.source = source;
        writeStoredJson(this.SOURCE_KEY, source);
    },

    cityFor(source) {
        const cities = Array.isArray(appData.prayerCities) ? appData.prayerCities : [];
        return cities.find(c => c.id === source.id)
            || cities.find(c => c.id === appData.prayerDefaultCity)
            || cities[0]
            || { id: 'constantine', ar: 'قسنطينة', api: 'Constantine' };
    },

    sourceKey(source) {
        if (source.type === 'geo') return `geo:${Number(source.lat).toFixed(2)},${Number(source.lng).toFixed(2)}`;
        return `city:${source.id}`;
    },

    sourceLabel(source) {
        if (source.type === 'geo') return 'موقعك الحالي';
        return `${this.cityFor(source).ar} — الجزائر`;
    },

    syncControls() {
        const select = this.$('prayer-city');
        const place = this.$('prayer-place');
        if (select) select.value = this.source && this.source.type === 'city' ? this.source.id : '';
        if (place && this.source) place.textContent = this.sourceLabel(this.source);
    },

    apiUrl(source, apiDate) {
        if (source.type === 'geo') {
            const base = 'https://api.aladhan.com/v1/timings' + (apiDate ? `/${apiDate}` : '');
            return `${base}?latitude=${encodeURIComponent(source.lat)}&longitude=${encodeURIComponent(source.lng)}&method=3`;
        }
        const c = this.cityFor(source);
        return `https://api.aladhan.com/v1/timingsByCity/${apiDate}?city=${encodeURIComponent(c.api)}&country=Algeria&method=19`;
    },

    async fetchJson(url) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 12000) : null;
        try {
            const res = await fetch(url, { signal: controller ? controller.signal : undefined, headers: { Accept: 'application/json' } });
            let json = null;
            try { json = await res.json(); } catch (e) {}
            if (!res.ok) {
                const msg = (json && (json.message || (json.data && json.data.message))) || '';
                const err = new Error(msg || ('HTTP ' + res.status));
                err.status = res.status;
                throw err;
            }
            if (!json || json.code !== 200 || !json.data) throw new Error('invalid response');
            return json.data;
        } finally {
            if (timeout) clearTimeout(timeout);
        }
    },

    errorMessage(err) {
        if (err && err.name === 'AbortError') return 'انتهت مهلة الاتصال بخدمة المواقيت. تحقّق من اتصالك ثم أعد المحاولة.';
        if (err && err.status === 429) return 'خدمة المواقيت مزدحمة حاليًا. أعد المحاولة بعد قليل.';
        if (err && typeof err.status === 'number') return `تعذّر جلب المواقيت من الخدمة (رمز ${err.status}). أعد المحاولة بعد قليل.`;
        return 'تعذّر الاتصال بخدمة المواقيت. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.';
    },

    cleanTime(v) {
        if (!v) return '';
        const m = String(v).trim().match(/^(\d{1,2}):(\d{2})/);
        if (!m) return '';
        return `${m[1].padStart(2, '0')}:${m[2]}`;
    },

    hijriText(data) {
        const h = data && data.date && data.date.hijri;
        if (!h) return '';
        const wd = h.weekday && h.weekday.ar ? h.weekday.ar : '';
        const month = h.month && h.month.ar ? h.month.ar : '';
        return [wd, h.day, month, h.year ? `${h.year} هـ` : ''].filter(Boolean).join(' ');
    },

    gregorianText(iso) {
        const [y, m, d] = iso.split('-').map(Number);
        return `${d} ${AR_MONTHS[m - 1] || ''} ${y} م`;
    },

    buildState(data, source, tz, today) {
        const timings = data.timings || {};
        const schedule = this.PRAYER_DEFS.map(def => {
            const time = this.cleanTime(timings[def.key]);
            return {
                key: def.key, name: def.name, icon: def.icon, isPrayer: def.prayer, time,
                ts: time ? zonedTimeToUtc(today.iso, time, tz) : null
            };
        });
        return {
            source, tz, dateIso: today.iso, schedule,
            hijri: this.hijriText(data),
            gregorian: this.gregorianText(today.iso),
            tomorrowFajr: null
        };
    },

    pickNext(schedule, nowMs) {
        return schedule.find(row => row.isPrayer && row.ts && row.ts > nowMs) || null;
    },

    async load() {
        const source = this.source;
        if (!source) return;
        const seq = ++this.seq;
        this.hideMsg();
        this.setBusy(true);
        this.renderLoading();
        try {
            let tz = source.type === 'city' ? this.DEFAULT_TZ : ((this.state && this.state.tz) || this.DEFAULT_TZ);
            let today = dateInfoInTz(tz);
            let data;
            if (source.type === 'geo' && !(this.state && this.state.tz)) {
                // الموقع الجغرافي: نجلب أولًا دون تاريخ لمعرفة المنطقة الزمنية ثم نصحّح التاريخ إن اختلف
                data = await this.fetchJson(this.apiUrl(source, null));
                tz = (data.meta && data.meta.timezone) || this.DEFAULT_TZ;
                const tzInfo = dateInfoInTz(tz);
                const respIso = apiDateToIso(data.date && data.date.gregorian && data.date.gregorian.date);
                if (respIso !== tzInfo.iso) data = await this.fetchJson(this.apiUrl(source, tzInfo.api));
                today = tzInfo;
            } else {
                data = await this.fetchJson(this.apiUrl(source, today.api));
                if (data.meta && data.meta.timezone) tz = data.meta.timezone;
            }
            if (seq !== this.seq) return;

            const state = this.buildState(data, source, tz, today);
            if (!this.pickNext(state.schedule, Date.now())) {
                try {
                    const tmrIso = addDaysIso(today.iso, 1);
                    const tmrData = await this.fetchJson(this.apiUrl(source, isoToApiDate(tmrIso)));
                    if (seq !== this.seq) return;
                    const fajr = this.cleanTime(tmrData.timings && tmrData.timings.Fajr);
                    if (fajr) state.tomorrowFajr = { time: fajr, ts: zonedTimeToUtc(tmrIso, fajr, tz) };
                } catch (e) { /* يُعرض تنبيه وتحديث يدوي في البطاقة */ }
            }
            if (seq !== this.seq) return;

            this.state = state;
            this.cached = false;
            this.cacheError = '';
            writeStoredJson(this.CACHE_KEY, {
                key: this.sourceKey(source), source, tz, data,
                tomorrowFajr: state.tomorrowFajr || null, savedAt: Date.now()
            });
            this.render();
        } catch (err) {
            if (seq !== this.seq) return;
            const cache = readStoredJson(this.CACHE_KEY, null);
            const tzGuess = source.type === 'city' ? this.DEFAULT_TZ : ((cache && cache.tz) || this.DEFAULT_TZ);
            const today = dateInfoInTz(tzGuess);
            const cacheIso = cache && cache.data && cache.data.date ? apiDateToIso(cache.data.date.gregorian && cache.data.date.gregorian.date) : '';
            if (cache && cache.key === this.sourceKey(source) && cacheIso && cacheIso === today.iso) {
                const state = this.buildState(cache.data, source, cache.tz || tzGuess, today);
                if (cache.tomorrowFajr && cache.tomorrowFajr.time) {
                    state.tomorrowFajr = cache.tomorrowFajr.ts
                        ? cache.tomorrowFajr
                        : { time: cache.tomorrowFajr.time, ts: zonedTimeToUtc(addDaysIso(today.iso, 1), cache.tomorrowFajr.time, tzGuess) };
                }
                this.state = state;
                this.cached = true;
                this.cacheError = this.errorMessage(err);
                this.render();
            } else {
                this.state = null;
                this.countdownTarget = null;
                this.expireAt = null;
                this.renderError(this.errorMessage(err));
            }
        } finally {
            if (seq === this.seq) {
                this.setBusy(false);
                this.startTimer();
            }
        }
    },

    startTimer() {
        if (this.timer) clearInterval(this.timer);
        this.timer = setInterval(() => this.tick(), 1000);
    },

    tick() {
        const state = this.state;
        if (!state) return;
        const now = Date.now();
        if (this.expireAt && now >= this.expireAt + 500) {
            if (!this.busy && now - this.lastExpiryReload > 60000) {
                this.lastExpiryReload = now;
                this.expireAt = null;
                this.load();
            }
            return;
        }
        const el = this.$('prayer-countdown');
        if (el && this.countdownTarget) el.textContent = formatCountdown(this.countdownTarget - now);
    },

    announce(text) {
        const el = this.$('prayer-announce');
        if (el) el.textContent = text;
    },

    renderLoading() {
        const output = this.$('prayer-output');
        if (!output) return;
        output.innerHTML = '<div class="prayer-state"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i><span>جارٍ جلب مواقيت الصلاة…</span></div>';
    },

    renderError(message) {
        const output = this.$('prayer-output');
        if (!output) return;
        output.innerHTML = `<div class="prayer-error">
            <span><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> ${escapeHtml(message)}</span>
            <button type="button" class="worship-btn" data-prayer-retry><i class="fas fa-rotate-right" aria-hidden="true"></i> إعادة المحاولة</button>
        </div>`;
        this.announce(message);
    },

    render() {
        const state = this.state;
        const output = this.$('prayer-output');
        if (!state || !output) return;
        const place = this.$('prayer-place');
        if (place) place.textContent = this.sourceLabel(state.source);

        const now = Date.now();
        const next = this.pickNext(state.schedule, now);
        let nextRow = next;
        let isTomorrow = false;
        if (!next && state.tomorrowFajr && state.tomorrowFajr.ts > now) {
            nextRow = { key: 'Fajr', name: 'الفجر', time: state.tomorrowFajr.time, ts: state.tomorrowFajr.ts, isPrayer: true };
            isTomorrow = true;
        }
        this.countdownTarget = nextRow ? nextRow.ts : null;
        this.expireAt = nextRow ? nextRow.ts : null;

        const nextHtml = nextRow ? `
            <div class="prayer-next">
                <div class="prayer-next-main">
                    <span class="prayer-next-kicker"><i class="far fa-clock" aria-hidden="true"></i> الصلاة القادمة${isTomorrow ? ' — غدًا' : ''}</span>
                    <span class="prayer-next-name">${escapeHtml(nextRow.name)}</span>
                    <span class="prayer-next-time">${escapeHtml(nextRow.time)}</span>
                </div>
                <div class="prayer-next-side">
                    <span class="prayer-countdown-label">الوقت المتبقي</span>
                    <span class="prayer-countdown" id="prayer-countdown" dir="ltr">${formatCountdown(nextRow.ts - now)}</span>
                </div>
            </div>` : `
            <div class="prayer-next prayer-next-empty">
                <div class="prayer-next-main">
                    <span class="prayer-next-kicker"><i class="far fa-clock" aria-hidden="true"></i> الصلاة القادمة</span>
                    <span class="prayer-next-name">انتهت مواقيت اليوم</span>
                </div>
            </div>`;

        const rows = state.schedule.map(row => {
            if (!row.ts) return '';
            const isNext = !!next && next.key === row.key && next.ts === row.ts;
            const cls = ['prayer-row'];
            if (isNext) cls.push('is-next');
            if (!row.isPrayer) cls.push('is-sunrise');
            return `<li class="${cls.join(' ')}">
                <span class="prayer-row-name"><i class="fas ${row.icon}" aria-hidden="true"></i> ${escapeHtml(row.name)}${isNext ? ' <span class="prayer-row-pill">القادمة</span>' : ''}</span>
                <span class="prayer-row-time">${escapeHtml(row.time)}</span>
            </li>`;
        }).join('');

        const methodNote = state.source.type === 'geo'
            ? 'طريقة الحساب: رابطة العالم الإسلامي'
            : 'طريقة الحساب: وزارة الشؤون الدينية والأوقاف (الجزائر)';
        const cachedNote = this.cached
            ? `<p class="prayer-cached"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> <span>تعذّر التحديث${this.cacheError ? ' (' + escapeHtml(this.cacheError) + ')' : ''} — تُعرض بيانات اليوم المحفوظة.</span> <button type="button" class="prayer-retry-link" data-prayer-retry>إعادة المحاولة</button></p>`
            : '';
        const expiredNote = !nextRow
            ? `<p class="prayer-cached"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> <span>لم يتسنَّ جلب موعد فجر الغد.</span> <button type="button" class="prayer-retry-link" data-prayer-retry>تحديث</button></p>`
            : '';

        output.innerHTML = `
            ${cachedNote}
            ${nextHtml}
            <p class="prayer-date">
                <span><i class="far fa-calendar-days" aria-hidden="true"></i> ${escapeHtml(state.hijri || '')}</span>
                <span><i class="far fa-calendar" aria-hidden="true"></i> ${escapeHtml(state.gregorian || '')}</span>
            </p>
            <ul class="prayer-list" aria-label="مواقيت الصلاة اليومية">${rows}</ul>
            ${expiredNote}
            <p class="prayer-note">
                <span>${escapeHtml(methodNote)}</span>
                <span>المصدر: <a href="https://aladhan.com" target="_blank" rel="noopener">Aladhan</a></span>
            </p>
        `;
        this.announce(nextRow
            ? `الصلاة القادمة ${nextRow.name} في ${nextRow.time}${isTomorrow ? ' غدًا' : ''}`
            : 'انتهت مواقيت اليوم');
        this.tick();
    },

    useGeolocation() {
        if (!navigator.geolocation) {
            this.showMsg('المتصفح لا يدعم تحديد الموقع. اختر مدينتك من القائمة.');
            this.syncControls();
            return;
        }
        const geoBtn = this.$('prayer-geo');
        if (geoBtn) { geoBtn.disabled = true; geoBtn.classList.add('is-loading'); }
        this.showMsg('جارٍ تحديد موقعك…', 'info');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (geoBtn) { geoBtn.disabled = false; geoBtn.classList.remove('is-loading'); }
                this.hideMsg();
                this.state = null;
                this.setSource({ type: 'geo', lat: Number(pos.coords.latitude.toFixed(4)), lng: Number(pos.coords.longitude.toFixed(4)) });
                this.syncControls();
                this.load();
            },
            (err) => {
                if (geoBtn) { geoBtn.disabled = false; geoBtn.classList.remove('is-loading'); }
                let msg = 'تعذّر تحديد موقعك. اختر مدينتك من القائمة.';
                if (err && err.code === 1) msg = 'لم يُسمح بالوصول إلى الموقع. اختر مدينتك من القائمة أو اسمح بالوصول من إعدادات المتصفح.';
                else if (err && err.code === 3) msg = 'انتهت مهلة تحديد الموقع. أعد المحاولة أو اختر مدينتك من القائمة.';
                this.showMsg(msg);
                this.syncControls();
            },
            { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }
        );
    },

    showMsg(text, kind) {
        const el = this.$('prayer-msg');
        if (!el) return;
        el.textContent = text;
        el.hidden = false;
        el.classList.toggle('is-info', kind === 'info');
    },

    hideMsg() {
        const el = this.$('prayer-msg');
        if (el) { el.hidden = true; el.textContent = ''; }
    },

    setBusy(flag) {
        this.busy = !!flag;
        const output = this.$('prayer-output');
        if (output) output.setAttribute('aria-busy', flag ? 'true' : 'false');
    }
};

const QuranPlayer = {
    PREF_KEY: 'sf_quran_pref_v1',
    API_URL: 'https://mp3quran.net/api/v3/reciters?language=ar',
    options: [],
    current: null,
    surah: 1,
    initialized: false,
    loading: false,
    observer: null,

    $(id) { return document.getElementById(id); },

    init() {
        const card = this.$('quran-card');
        if (!card) return;
        const output = this.$('quran-output');
        if (output) output.addEventListener('click', (e) => {
            if (e.target.closest('[data-quran-retry]')) this.loadReciters();
        });
        // تحميل قائمة القرّاء عند اقتراب البطاقة من مجال الرؤية (تخفيفًا لحجم الصفحة)
        if (typeof IntersectionObserver === 'function') {
            this.observer = new IntersectionObserver((entries) => {
                if (entries.some(en => en.isIntersecting)) this.loadReciters();
            }, { rootMargin: '400px 0px' });
            this.observer.observe(card);
        } else {
            this.loadReciters();
        }
    },

    async loadReciters() {
        if (this.initialized || this.loading) return;
        this.loading = true;
        this.renderLoading();
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 15000) : null;
        try {
            const res = await fetch(this.API_URL, { signal: controller ? controller.signal : undefined, headers: { Accept: 'application/json' } });
            if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
            const json = await res.json();
            const reciters = Array.isArray(json && json.reciters) ? json.reciters : [];
            if (!reciters.length) throw new Error('empty');
            this.prepare(reciters);
            if (!this.options.length) throw new Error('empty');
            if (this.observer) { this.observer.disconnect(); this.observer = null; }
            this.initialized = true;
            this.render();
        } catch (err) {
            this.renderError(err);
        } finally {
            if (timeout) clearTimeout(timeout);
            this.loading = false;
        }
    },

    prepare(reciters) {
        const options = [];
        reciters.forEach(r => {
            const moshafs = Array.isArray(r.moshaf) ? r.moshaf : [];
            const multi = moshafs.length > 1;
            moshafs.forEach(m => {
                const surahs = String(m.surah_list || '').split(',')
                    .map(n => parseInt(n, 10))
                    .filter(n => n >= 1 && n <= 114);
                if (!m.server || !surahs.length) return;
                options.push({
                    key: `${r.id}:${m.id}`,
                    reciterName: r.name,
                    moshafName: m.name || '',
                    server: String(m.server).replace(/\/?$/, '/'),
                    surahs,
                    label: multi && m.name ? `${r.name} — ${m.name}` : r.name
                });
            });
        });
        options.sort((a, b) => a.label.localeCompare(b.label, 'ar'));
        this.options = options;
    },

    defaultOption() {
        return this.options.find(o => /مشاري/.test(o.reciterName) && o.surahs.length >= 100)
            || this.options.find(o => o.surahs.length >= 114)
            || this.options[0];
    },

    resolvePref() {
        const pref = readStoredJson(this.PREF_KEY, null);
        let option = null;
        if (pref && pref.key) option = this.options.find(o => o.key === pref.key) || null;
        if (!option && pref && pref.server) option = this.options.find(o => o.server === pref.server) || null;
        if (!option) option = this.defaultOption();
        let surah = pref && pref.surah ? parseInt(pref.surah, 10) : 1;
        if (!option.surahs.includes(surah)) surah = option.surahs.includes(1) ? 1 : option.surahs[0];
        return { option, surah };
    },

    savePref() {
        if (!this.current) return;
        writeStoredJson(this.PREF_KEY, { key: this.current.key, server: this.current.server, surah: this.surah });
    },

    surahName(n) {
        return (appData.quranSurahs || [])[n - 1] || `سورة ${n}`;
    },

    renderLoading() {
        const out = this.$('quran-output');
        if (!out) return;
        out.setAttribute('aria-busy', 'true');
        out.innerHTML = '<div class="quran-state"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i><span>جارٍ تحميل قائمة القرّاء…</span></div>';
    },

    renderError() {
        const out = this.$('quran-output');
        if (!out) return;
        out.setAttribute('aria-busy', 'false');
        out.innerHTML = `<div class="quran-error">
            <span><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> تعذّر تحميل قائمة القرّاء من mp3quran.net. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.</span>
            <button type="button" class="worship-btn" data-quran-retry><i class="fas fa-rotate-right" aria-hidden="true"></i> إعادة المحاولة</button>
        </div>`;
    },

    render() {
        const out = this.$('quran-output');
        if (!out) return;
        const { option, surah } = this.resolvePref();
        this.current = option;
        this.surah = surah;
        const reciterOptions = this.options.map(o =>
            `<option value="${escapeHtml(o.key)}"${o.key === option.key ? ' selected' : ''}>${escapeHtml(o.label)}</option>`
        ).join('');
        const surahOptions = option.surahs.map(n =>
            `<option value="${n}"${n === surah ? ' selected' : ''}>${n}. ${escapeHtml(this.surahName(n))}</option>`
        ).join('');
        out.setAttribute('aria-busy', 'false');
        out.innerHTML = `
            <div class="quran-controls">
                <div class="quran-field">
                    <label class="quran-label" for="quran-reciter">القارئ والرواية</label>
                    <select id="quran-reciter" class="worship-select" aria-label="اختر القارئ والرواية">${reciterOptions}</select>
                </div>
                <div class="quran-field">
                    <label class="quran-label" for="quran-surah">السورة</label>
                    <select id="quran-surah" class="worship-select" aria-label="اختر السورة">${surahOptions}</select>
                </div>
            </div>
            <div class="quran-now">
                <i class="fas fa-volume-high" aria-hidden="true"></i>
                <span>الآن: <strong id="quran-now-title">${escapeHtml(this.surahName(surah))}</strong> — بصوت <span id="quran-now-reciter">${escapeHtml(option.reciterName)}</span></span>
            </div>
            <audio id="quran-audio" class="quran-audio" controls preload="none" aria-label="مشغّل تلاوة القرآن الكريم"></audio>
            <p class="quran-status" id="quran-status" aria-live="polite"></p>
            <div class="quran-links">
                <a class="worship-btn worship-btn-soft" id="quran-download" href="#" download><i class="fas fa-download" aria-hidden="true"></i> تحميل التلاوة (MP3)</a>
                <a class="worship-btn worship-btn-soft" href="https://mp3quran.net/" target="_blank" rel="noopener">موقع mp3quran.net <i class="fas fa-up-right-from-square" aria-hidden="true"></i></a>
            </div>
        `;

        const reciterSelect = this.$('quran-reciter');
        const surahSelect = this.$('quran-surah');
        const audio = this.$('quran-audio');
        if (reciterSelect) reciterSelect.addEventListener('change', () => this.onReciterChange(reciterSelect.value));
        if (surahSelect) surahSelect.addEventListener('change', () => this.onSurahChange(parseInt(surahSelect.value, 10)));
        if (audio) {
            audio.addEventListener('playing', () => this.setStatus('جارٍ تشغيل التلاوة…', 'playing'));
            audio.addEventListener('waiting', () => this.setStatus('جارٍ تحميل التلاوة…', 'loading'));
            audio.addEventListener('pause', () => { if (!audio.ended) this.setStatus('', ''); });
            audio.addEventListener('ended', () => this.setStatus('انتهت التلاوة.', ''));
            audio.addEventListener('error', () => this.setStatus('تعذّر تشغيل التلاوة. تحقّق من اتصالك أو اختر قارئًا آخر.', 'error'));
        }
        this.setTrack(false);
    },

    trackUrl(option, surah) {
        return option.server + String(surah).padStart(3, '0') + '.mp3';
    },

    setTrack(autoplay) {
        const option = this.current;
        if (!option) return;
        const url = this.trackUrl(option, this.surah);
        const audio = this.$('quran-audio');
        const title = this.$('quran-now-title');
        const reciter = this.$('quran-now-reciter');
        const dl = this.$('quran-download');
        if (title) title.textContent = this.surahName(this.surah);
        if (reciter) reciter.textContent = option.reciterName + (option.moshafName ? ` — ${option.moshafName}` : '');
        if (dl) {
            dl.href = url;
            dl.setAttribute('download', `${String(this.surah).padStart(3, '0')}-${option.reciterName}.mp3`);
        }
        if (audio) {
            if (audio.getAttribute('src') !== url) {
                audio.setAttribute('src', url);
                audio.load();
            }
            this.setStatus('', '');
            if (autoplay) {
                const p = audio.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            }
        }
    },

    onReciterChange(key) {
        const option = this.options.find(o => o.key === key);
        if (!option) return;
        this.current = option;
        if (!option.surahs.includes(this.surah)) this.surah = option.surahs.includes(1) ? 1 : option.surahs[0];
        const surahSelect = this.$('quran-surah');
        if (surahSelect) {
            surahSelect.innerHTML = option.surahs.map(n =>
                `<option value="${n}"${n === this.surah ? ' selected' : ''}>${n}. ${escapeHtml(this.surahName(n))}</option>`
            ).join('');
        }
        this.savePref();
        this.setTrack(true);
    },

    onSurahChange(n) {
        if (!this.current || !this.current.surahs.includes(n)) return;
        this.surah = n;
        this.savePref();
        this.setTrack(true);
    },

    setStatus(text, kind) {
        const el = this.$('quran-status');
        if (!el) return;
        el.textContent = text;
        el.classList.toggle('is-error', kind === 'error');
        el.classList.toggle('is-ok', kind === 'playing');
    }
};

// 3. Content Rendering
const Renderer = {
    init() {
        // عزل تهيئة كل قسم: فشل أي قسم لا يمنع ظهور بقية الأقسام (خاصة المرئيات)
        const steps = [
            () => this.renderCategories(),
            () => this.renderDoubts(),
            () => this.renderLibraryPreview(),
            () => this.renderFullLibrary(),
            () => MediaHub.init(),
            () => PrayerTimes.init(),
            () => QuranPlayer.init()
        ];
        steps.forEach(step => {
            try { step(); } catch (e) { console.error('[Renderer] init step failed:', e); }
        });
    },

    renderCategories() {
        const container = document.getElementById("categories-container");
        if (!container) return;

        const icons = {
            "تدوين_السنة": "fa-pen-nib",
            "مصدر_الفقه": "fa-book-open",
            "عدالة_الصحابة": "fa-scale-balanced",
            "منهج_المحدثين": "fa-microscope",
            "التعارض_الظاهري": "fa-code-compare",
            "الاستشراق": "fa-globe",
            "الحديث_والسياسة": "fa-gavel"
        };

        let html = appData.categories.map(cat => `
            <div class="axis-card" onclick="window.filterByCat('${cat.id}')">
                <i class="fas ${icons[cat.id] || 'fa-folder'}" style="color: ${cat.color}"></i>
                <h3>${cat.name}</h3>
            </div>
        `).join('');

        // Add special scholarly cards
        html += `
            <div class="axis-card scholarly-card" onclick="showPage('istishraq')" style="border-right-color: #f39c12; background-color: #fffaf0;">
                <i class="fas fa-map-location-dot" style="color: #f39c12"></i>
                <h3>خريطة شبهات الاستشراق</h3>
                <p>خريطة مفاهيمية لشبهات الاستشراق وقواعد هدمها</p>
            </div>
            <div class="axis-card scholarly-card" onclick="showPage('hadatha')" style="border-right-color: #065f46; background-color: #f0fdf4;">
                <i class="fas fa-book-open-reader" style="color: #065f46"></i>
                <h3>نافذة على الحداثة</h3>
                <p>دراسة نقدية لموقف الفكر الحداثي من السنة</p>
            </div>
        `;
        container.innerHTML = html;
    },

    renderDoubts(filterTerm = "", categoryId = 'all') {
        const container = document.getElementById("doubts-container");
        if (!container) return;

        let filtered = categoryId === 'all' 
            ? appData.doubts 
            : appData.doubts.filter(d => d.categoryId === categoryId);

        if (filterTerm) {
            const term = filterTerm.toLowerCase();
            filtered = filtered.filter(d => 
                d.title.toLowerCase().includes(term) || 
                d.analysis.toLowerCase().includes(term)
            );
        }

        container.innerHTML = filtered.map(doubt => {
            const cat = appData.categories.find(c => c.id === doubt.categoryId) || { color: '#666', name: 'عام' };
            return `
                <div class="doubt-card" style="border-right-color: ${cat.color}" onclick="window.openDoubt(${doubt.id})">
                    <span class="cat" style="color: ${cat.color}">${cat.name}</span>
                    <h3>${doubt.title}</h3>
                    <p>${doubt.analysis.substring(0, 150)}...</p>
                    <span class="read-more">اقرأ الرد العلمي الكامل ←</span>
                </div>
            `;
        }).join('');
    },

    renderLibraryPreview() {
        const container = document.getElementById("library-preview");
        if (!container) return;
        container.innerHTML = appData.library.slice(0, 5).map(item => `
            <div class="side-item">
                <i class="fas fa-file-pdf"></i>
                <div class="side-text">
                    <a href="${item.link}" target="_blank" rel="noopener"><span>${item.title}</span></a>
                </div>
            </div>
        `).join('');
    },

    renderFullLibrary() {
        const container = document.getElementById("full-library-container");
        if (!container) return;
        container.innerHTML = appData.library.map(item => `
            <article class="lib-card" style="--lib-accent: ${item.color || '#c5a059'}">
                <span class="tag">${item.type}</span>
                <h3>${item.title}</h3>
                <p class="lib-author">إعداد: ${item.author || 'نخبة من الباحثين'}</p>
                <a href="${item.link}" target="_blank" rel="noopener" class="read-btn">تحميل / قراءة <i class="fas fa-arrow-left" aria-hidden="true"></i></a>
            </article>
        `).join('');
    }
};

// 4. Global Interaction Handlers
window.filterByCat = function(catId) {
    Renderer.renderDoubts("", catId);
    showPage('axes');
    setTimeout(() => {
        const d = document.getElementById("doubts");
        if(d) {
            const nav = document.querySelector('.sticky-nav');
            const offset = (nav ? nav.getBoundingClientRect().height : 60) + 16;
            const bodyRect = document.body.getBoundingClientRect().top;
            const elementRect = d.getBoundingClientRect().top;
            const offsetPosition = elementRect - bodyRect - offset;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
    }, 150);
};

// فتح تعريف المفهوم في النافذة المنبثقة نفسها المستخدمة لعرض «الرد العلمي الكامل»
window.openConcept = function(cardEl) {
    const modal = document.getElementById("doubt-modal");
    const modalBody = document.getElementById("modal-body");
    if (!modal || !modalBody || !cardEl) return;
    const full = cardEl.querySelector('.full-content');
    const titleEl = cardEl.querySelector('h3');
    const iconEl = cardEl.querySelector('.concept-icon');
    const iconStyle = iconEl ? (iconEl.getAttribute('style') || '') : '';
    const iconHtml = iconEl ? iconEl.innerHTML : '';
    modalBody.innerHTML = `
        <div class="article-header concept-modal-header">
            ${iconEl ? `<span class="concept-modal-icon" style="${iconStyle}" aria-hidden="true">${iconHtml}</span>` : ''}
            <h2>${titleEl ? titleEl.textContent : ''}</h2>
        </div>
        <div class="article-content concept-modal-content">
            ${full ? full.innerHTML : ''}
        </div>
    `;
    openModalEl(modal);
    const content = modal.querySelector('.modal-content');
    if (content) content.scrollTop = 0;
    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) closeBtn.focus();
};

// فتح بطاقة مفهوم بلوحة المفاتيح (Enter / مسافة)
document.addEventListener('keydown', (e) => {
    const card = e.target && e.target.closest ? e.target.closest('.concept-card') : null;
    if (!card) return;
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.openConcept(card);
    }
});

window.openDoubt = function(id) {
    const doubt = appData.doubts.find(d => d.id === id);
    if (!doubt) return;
    const cat = appData.categories.find(c => c.id === doubt.categoryId) || { color: '#666' };
    
    const modal = document.getElementById("doubt-modal");
    const modalBody = document.getElementById("modal-body");
    if (modal && modalBody) {
        modalBody.innerHTML = `
            <div class="article-header">
                <span style="color: ${cat.color}">${cat.name}</span>
                <h2>${doubt.title}</h2>
            </div>
            <div class="article-content">
                <h3>التحليل العلمي</h3>
                <p>${doubt.analysis}</p>
                <h3>الرد الموثق</h3>
                <ul>${doubt.refutation.map(r => `<li>${r}</li>`).join('')}</ul>
                ${doubt.references && doubt.references.length > 0 ? `
                <h3>المصادر والمراجع</h3>
                <ul class="ref-list">${doubt.references.map(ref => `<li>${ref}</li>`).join('')}</ul>
                ` : ''}
            </div>
        `;
        openModalEl(modal);
    }
};

// 4.b Whole-site search (بحث في الموقع كله: الشبهات، الكتب، المرئيات، المفاهيم، الدراسات، الأدوات)
function normalizeArabicText(s) {
    return String(s || '')
        .toLowerCase()
        .replace(/[ً-ٰٟـ]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();
}

function searchSnippet(text, rawTerm) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    const idx = normalizeArabicText(t).indexOf(normalizeArabicText(rawTerm));
    if (idx < 0) return t.slice(0, 160);
    const start = Math.max(0, idx - 45);
    const end = Math.min(t.length, idx + 150);
    return (start > 0 ? '… ' : '') + t.slice(start, end) + (end < t.length ? ' …' : '');
}

function collectSearchEntries() {
    const entries = [];
    const push = (type, title, text, action) => {
        title = String(title || '').replace(/\s+/g, ' ').trim();
        if (title) entries.push({ type, title, text: String(text || ''), action });
    };
    const scrollToEl = (el, delay) => setTimeout(() => { if (el) el.scrollIntoView({ block: 'start' }); }, delay || 200);

    // الشبهات والردود
    ((typeof appData !== 'undefined' && appData.doubts) || []).forEach(d => {
        const cat = ((appData.categories || []).find(c => c.id === d.categoryId) || {});
        push('رد على شبهة', d.title,
            [d.analysis, (d.refutation || []).join(' '), (d.references || []).join(' '), cat.name || ''].join(' '),
            () => { showPage('axes'); setTimeout(() => window.openDoubt(d.id), 150); });
    });

    // الكتب والدراسات
    ((typeof appData !== 'undefined' && appData.library) || []).forEach(item => {
        push('كتاب أو دراسة', item.title, [item.author || '', item.type || ''].join(' '),
            () => { showPage('library'); scrollToEl(document.getElementById('library'), 250); });
    });

    // المرئيات المختارة
    let videosList = [];
    try { videosList = MediaHub.getVideos(); } catch (e) { videosList = (appData.videos || []); }
    videosList.forEach(v => {
        push('مرئيات', v.title, [v.speaker || '', v.channel || '', v.topic || '', v.duration || ''].join(' '),
            () => window.__goToVideo(v.id));
    });

    // قوائم التشغيل
    ((typeof appData !== 'undefined' && appData.playlists) || []).forEach(pl => {
        const f = pl.featured || {};
        push('قائمة تشغيل', pl.title, [pl.scholar || '', f.title || '', f.speaker || '', f.channel || ''].join(' '),
            () => window.__goToPlaylists());
    });

    // البودكاست والصوتيات
    ((typeof appData !== 'undefined' && appData.podcasts) || []).forEach(p => {
        push('بودكاست', p.title, [p.speaker || p.scholar || '', p.desc || ''].join(' '),
            () => window.__goToPlaylists());
    });

    // مفاهيم وتعريفات (من بطاقات الصفحة نفسها)
    document.querySelectorAll('.concept-card').forEach(card => {
        const h = card.querySelector('h3');
        push('مفهوم وتعريف', h ? h.textContent : '', card.innerText || '',
            () => { showPage('concepts'); setTimeout(() => window.openConcept(card), 180); });
    });

    // صفحات الدراسة: الأكورديونات وبطاقات القواعد والأقسام
    document.querySelectorAll('.study-page .accordion').forEach(btn => {
        const page = btn.closest('.study-page');
        if (!page) return;
        const pageId = page.id.replace(/-page$/, '');
        const panel = btn.nextElementSibling;
        push('دراسة', btn.textContent, panel ? panel.innerText : '',
            () => {
                showPage(pageId);
                setTimeout(() => {
                    btn.scrollIntoView({ block: 'start' });
                    if (!btn.classList.contains('active')) btn.click();
                }, 200);
            });
    });
    document.querySelectorAll('.study-page .rule-card').forEach(card => {
        const page = card.closest('.study-page');
        if (!page) return;
        const pageId = page.id.replace(/-page$/, '');
        const t = card.querySelector('.rule-title');
        push('دراسة', t ? t.textContent : '', card.innerText || '',
            () => { showPage(pageId); scrollToEl(card, 250); });
    });
    document.querySelectorAll('.study-page .section[id]').forEach(sec => {
        if (sec.querySelector('.accordion, .rule-card')) return; // تغطيها الإدخالات الأدق أعلاه
        const page = sec.closest('.study-page');
        if (!page) return;
        const pageId = page.id.replace(/-page$/, '');
        const h = sec.querySelector('.ist-h2, .ssite-section-title, h2');
        push('دراسة', h ? h.textContent : '', sec.innerText || '',
            () => { showPage(pageId); scrollToEl(sec, 250); });
    });
    // أقسام صفحة الحداثة بصيغة <section id="hd-…">
    document.querySelectorAll('.study-page section[id]').forEach(sec => {
        if (sec.closest('.section')) return; // داخل قسم استشراقي، يغطيه إدخال القسم الأب
        const page = sec.closest('.study-page');
        if (!page) return;
        const pageId = page.id.replace(/-page$/, '');
        const h = sec.querySelector('.ssite-section-title, .ist-h2, h2, h3');
        push('دراسة', h ? h.textContent : '', sec.innerText || '',
            () => { showPage(pageId); scrollToEl(sec, 250); });
    });

    // بطاقات أدوات البحث العلمي
    document.querySelectorAll('.bahith-card').forEach(card => {
        const h = card.querySelector('h3');
        push('أداة بحث', h ? h.textContent : '', card.innerText || '',
            () => { showPage('bahith'); scrollToEl(card, 300); });
    });

    return entries;
}

let currentSearchResults = [];
const SEARCH_TAG_CLASSES = {
    'رد على شبهة': 'sr-doubt',
    'كتاب أو دراسة': 'sr-book',
    'مرئيات': 'sr-video',
    'قائمة تشغيل': 'sr-playlist',
    'بودكاست': 'sr-podcast',
    'مفهوم وتعريف': 'sr-concept',
    'دراسة': 'sr-study',
    'أداة بحث': 'sr-tool'
};

function openSiteSearch(rawTerm) {
    const term = String(rawTerm || '').trim();
    const q = normalizeArabicText(term);
    if (!q) return;
    const results = collectSearchEntries()
        .filter(e => normalizeArabicText(e.title + ' ' + e.text).includes(q))
        .slice(0, 40);
    currentSearchResults = results;

    const modal = document.getElementById('search-modal');
    const body = document.getElementById('search-results-body');
    if (!modal || !body) return;

    const head = `<div class="article-header"><span>نتائج البحث في الموقع كله</span><h2 id="search-modal-title">نتائج البحث عن: «${escapeHtml(term)}»</h2></div>`;
    if (!results.length) {
        body.innerHTML = head + `<div class="article-content"><p class="search-empty">لا توجد نتائج مطابقة في الموقع. جرّب كلمة أخرى.</p></div>`;
    } else {
        body.innerHTML = head + `<p class="search-count">${results.length} نتيجة</p><div class="search-results">` +
            results.map((r, i) => `
                <button type="button" class="search-result-item" data-search-idx="${i}">
                    <span class="sr-tag ${SEARCH_TAG_CLASSES[r.type] || 'sr-study'}">${escapeHtml(r.type)}</span>
                    <span class="sr-title">${escapeHtml(r.title)}</span>
                    <span class="sr-snippet">${escapeHtml(searchSnippet(r.text, term))}</span>
                </button>`).join('') + `</div>`;
    }
    openModalEl(modal);
    const content = modal.querySelector('.modal-content');
    if (content) content.scrollTop = 0;
    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) closeBtn.focus();
}

document.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('[data-search-idx]') : null;
    if (!btn) return;
    const result = currentSearchResults[parseInt(btn.getAttribute('data-search-idx'), 10)];
    const modal = document.getElementById('search-modal');
    if (modal) closeModalEl(modal, { instant: true });
    if (result && result.action) result.action();
});

// 5. App Initialization
document.addEventListener("DOMContentLoaded", () => {
    // 1. Initial Render
    Renderer.init();

    // 2. Search Integration
    const searchBtn = document.getElementById("search-btn");
    const searchInput = document.getElementById("search-input");
    if (searchBtn && searchInput) {
        const handleSearch = () => {
            const term = searchInput.value.trim();
            if (term) openSiteSearch(term);
        };
        searchBtn.onclick = handleSearch;
        searchInput.onkeypress = (e) => { if (e.key === 'Enter') handleSearch(); };
    }

    // 3. Modal Close (زر الإغلاق × ، النقر خارج النافذة، أو مفتاح Escape) — لكل النوافذ
    const closeAnyModal = (modalEl) => {
        if (modalEl) closeModalEl(modalEl);
        document.body.style.overflow = "auto";
    };
    document.querySelectorAll(".close-modal").forEach(btn => {
        btn.onclick = () => closeAnyModal(btn.closest('.modal'));
        btn.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                closeAnyModal(btn.closest('.modal'));
            }
        };
    });
    document.querySelectorAll('.modal').forEach(modalEl => {
        modalEl.addEventListener('click', (e) => {
            if (e.target === modalEl) closeAnyModal(modalEl);
        });
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        document.querySelectorAll('.modal').forEach(modalEl => {
            if (modalEl.style.display === "flex") closeAnyModal(modalEl);
        });
    });

    // 4. Check initial hash
    const initialHash = window.location.hash.substring(1);
    if (initialHash) {
        const studySection = document.getElementById(initialHash);
        const studyWrap = studySection ? studySection.closest('.study-page') : null;
        if (studyWrap) {
            showPage(studyWrap.id.replace(/-page$/, ''));
            try { history.replaceState(null, '', '#' + initialHash); } catch (e) {}
            setTimeout(() => studySection.scrollIntoView(), 60);
        } else {
            showPage(initialHash);
        }
    }
    if (window.__updateStudyTOC) window.__updateStudyTOC();
});

// Accordion Support
document.addEventListener('click', (e) => {
    if (!e.target || !e.target.classList || !e.target.classList.contains('accordion')) return;
    const btn = e.target;
    if (window.HisnMotion && window.HisnMotion.toggleAccordion) {
        window.HisnMotion.toggleAccordion(btn);
        return;
    }
    const isOpen = btn.classList.toggle('active');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    const panel = btn.nextElementSibling;
    if (panel) {
        panel.style.display = panel.style.display === "block" ? "none" : "block";
    }
});
document.querySelectorAll('.accordion').forEach(btn => btn.setAttribute('aria-expanded', 'false'));

// 6. Unified Study Pages: reading size control, active TOC & mobile TOC
(function initStudyPages() {
    const SIZES = ['sm', 'md', 'lg'];

    // --- Reading size preference (حجم خط الموقع كله) ---
    const fontDecBtn = document.getElementById('font-decrease');
    const fontIncBtn = document.getElementById('font-increase');
    const applyReadingSize = (size) => {
        if (!SIZES.includes(size)) size = 'md';
        document.documentElement.setAttribute('data-reading-size', size);
        document.querySelectorAll('[data-reading-controls] .rc-btn').forEach(btn => {
            const active = btn.dataset.size === size;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const idx = SIZES.indexOf(size);
        if (fontDecBtn) fontDecBtn.disabled = idx <= 0;
        if (fontIncBtn) fontIncBtn.disabled = idx >= SIZES.length - 1;
    };
    let savedSize = 'md';
    try { savedSize = localStorage.getItem('studyReadingSize') || 'md'; } catch (e) {}
    applyReadingSize(savedSize);

    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-reading-controls] .rc-btn');
        if (!btn) return;
        const size = btn.dataset.size;
        try { localStorage.setItem('studyReadingSize', size); } catch (err) {}
        applyReadingSize(size);
    });

    // أزرار التكبير/التصغير في شريط التنقل: خطوة واحدة في SIZES
    const stepReadingSize = (delta) => {
        const current = document.documentElement.getAttribute('data-reading-size') || 'md';
        const idx = Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(current) + delta));
        const size = SIZES[idx];
        try { localStorage.setItem('studyReadingSize', size); } catch (err) {}
        applyReadingSize(size);
    };
    if (fontDecBtn) fontDecBtn.addEventListener('click', () => stepReadingSize(-1));
    if (fontIncBtn) fontIncBtn.addEventListener('click', () => stepReadingSize(1));

    // --- Active TOC (scrollspy) for study pages ---
    const updateTOC = () => {
        const visiblePages = [...document.querySelectorAll('.study-page')].filter(p => p.offsetParent !== null);
        if (!visiblePages.length) return;
        const page = visiblePages[0];
        const links = [...page.querySelectorAll('.study-toc a, .study-toc-mobile a')];
        if (!links.length) return;

        const ids = [...new Set(links.map(a => (a.getAttribute('href') || '').replace('#', '')).filter(Boolean))];
        const sections = ids.map(id => document.getElementById(id)).filter(Boolean);
        if (!sections.length) return;

        const nav = document.querySelector('.sticky-nav');
        const navBottom = nav ? nav.getBoundingClientRect().height : 0;
        const threshold = navBottom + 110;
        let current = sections[0];

        sections.forEach(sec => {
            if (sec.getBoundingClientRect().top <= threshold) current = sec;
        });
        if ((window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 4)) {
            current = sections[sections.length - 1];
        }

        links.forEach(a => {
            const isActive = a.getAttribute('href') === '#' + current.id;
            a.classList.toggle('is-active', isActive);
            if (isActive) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
    };
    window.__updateStudyTOC = updateTOC;

    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { ticking = false; updateTOC(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    // Close mobile TOC after choosing a section
    document.addEventListener('click', (e) => {
        const link = e.target.closest('.study-toc-mobile a');
        if (!link) return;
        const details = link.closest('details');
        if (details) setTimeout(() => { details.open = false; }, 120);
    });

    updateTOC();
})();

// 7. Site theme (الوضع الليلي) — يُطبَّق فعلياً في <head> قبل رسم الصفحة
(function initTheme() {
    const btn = document.getElementById('theme-toggle');
    const root = document.documentElement;

    function applyTheme(theme) {
        const dark = theme === 'dark';
        root.setAttribute('data-theme', dark ? 'dark' : 'light');
        if (btn) {
            btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
            btn.setAttribute('aria-label', dark ? 'الوضع النهاري' : 'الوضع الليلي');
            btn.title = dark ? 'الوضع النهاري' : 'الوضع الليلي';
            btn.innerHTML = `<i class="fas ${dark ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i>`;
        }
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', dark ? '#121713' : '#08731f');
    }

    const current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(current);

    if (btn) {
        btn.addEventListener('click', () => {
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            try { localStorage.setItem('siteTheme', next); } catch (e) {}
        });
    }

    // اتباع نظام الجهاز ما لم يختر الزائر مظهراً بنفسه
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (e) => {
        let saved = null;
        try { saved = localStorage.getItem('siteTheme'); } catch (err) {}
        if (saved !== 'dark' && saved !== 'light') applyTheme(e.matches ? 'dark' : 'light');
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
    else if (mq.addListener) mq.addListener(onSystemChange);
})();
