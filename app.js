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

                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }, 100);
        } else {
            console.warn("[Navigation] Section not found:", pageId);
            window.scrollTo({ top: 0, behavior: 'smooth' });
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

    init() {
        const hub = document.getElementById('media-hub');
        if (!hub) return;
        const videos = Array.isArray(appData.videos) ? appData.videos : [];
        const playlists = Array.isArray(appData.playlists) ? appData.playlists : [];
        const podcasts = Array.isArray(appData.podcasts) ? appData.podcasts : [];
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
        const videos = Array.isArray(appData.videos) ? appData.videos : [];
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
        const videos = Array.isArray(appData.videos) ? appData.videos : [];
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
            panel.hidden = !selected;
            panel.classList.toggle('is-active', selected);
        });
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
        const videos = Array.isArray(appData.videos) ? appData.videos : [];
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
                const video = (appData.videos || []).find(v => v.id === this.activeVideoId);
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

// 3. Content Rendering
const Renderer = {
    init() {
        this.renderCategories();
        this.renderDoubts();
        this.renderLibraryPreview();
        this.renderFullLibrary();
        MediaHub.init();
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

window.toggleCard = function(el) {
    el.classList.toggle('collapsed');
};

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
        modal.style.display = "flex";
        document.body.style.overflow = "hidden";
    }
};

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
            if (term) {
                Renderer.renderDoubts(term);
                showPage('axes');
            }
        };
        searchBtn.onclick = handleSearch;
        searchInput.onkeypress = (e) => { if (e.key === 'Enter') handleSearch(); };
    }

    // 3. Modal Close
    const closeModal = document.querySelector(".close-modal");
    if (closeModal) {
        closeModal.onclick = () => {
            document.getElementById("doubt-modal").style.display = "none";
            document.body.style.overflow = "auto";
        };
    }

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
    if (e.target.classList.contains('accordion')) {
        const isOpen = e.target.classList.toggle('active');
        e.target.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        const panel = e.target.nextElementSibling;
        if (panel) {
            panel.style.display = panel.style.display === "block" ? "none" : "block";
        }
    }
});
document.querySelectorAll('.accordion').forEach(btn => btn.setAttribute('aria-expanded', 'false'));

// 6. Unified Study Pages: reading size control, active TOC & mobile TOC
(function initStudyPages() {
    const SIZES = ['sm', 'md', 'lg'];

    // --- Reading size preference ---
    const applyReadingSize = (size) => {
        if (!SIZES.includes(size)) size = 'md';
        document.documentElement.setAttribute('data-reading-size', size);
        document.querySelectorAll('[data-reading-controls] .rc-btn').forEach(btn => {
            const active = btn.dataset.size === size;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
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
