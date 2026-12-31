/* =========================================================
   دليل منصّات الحديث — interactions
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- helpers ---------- */
  function toArabicDigits(value) {
    return String(value);
  }
  function formatArabic(value) {
    var s = String(Math.round(value));
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += ',';
      out += s[i];
    }
    return out;
  }
  function normalize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064A0-9a-z\s.-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- theme ---------- */
  var themeToggle = document.getElementById('themeToggle');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (themeToggle) themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#08110f' : '#0f3d33');
  }

  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('hadith-dir-theme', next); } catch (e) {}
    });
  }

  /* ---------- header / progress / to-top ---------- */
  var header = document.getElementById('header');
  var progress = document.getElementById('progress');
  var toTop = document.getElementById('toTop');
  var ticking = false;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var max = document.documentElement.scrollHeight - window.innerHeight;

    if (header) header.classList.toggle('scrolled', y > 24);
    if (progress) progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    if (toTop) toTop.classList.toggle('show', y > 700);

    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- mobile menu ---------- */
  var nav = document.getElementById('nav');
  var menuBtn = document.getElementById('menuBtn');

  function closeMenu() {
    if (!nav || !menuBtn) return;
    nav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'فتح القائمة');
  }

  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target) && !menuBtn.contains(e.target)) closeMenu();
    });
  }

  /* ---------- reveal on scroll ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    reveals.forEach(function (el) { revealObserver.observe(el); });

    // شبكة أمان: أي عنصر داخل الشاشة ولم يُفعَّل بالمراقب يُظهَر عند التحميل/التمرير
    var revealFallback = function () {
      reveals.forEach(function (el) {
        if (el.classList.contains('in')) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight + 160 && r.bottom > -40) el.classList.add('in');
      });
    };
    window.addEventListener('load', revealFallback);
    window.addEventListener('scroll', revealFallback, { passive: true });
    window.setTimeout(revealFallback, 1200);
  }

  /* ---------- animated counters ---------- */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));

  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    if (reduceMotion) { el.textContent = formatArabic(target); return; }

    var start = null;
    var duration = 1500;

    function frame(now) {
      if (start === null) start = now;
      var t = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatArabic(target * eased);
      if (t < 1) window.requestAnimationFrame(frame);
      else el.textContent = formatArabic(target);
    }
    window.requestAnimationFrame(frame);
  }

  if ('IntersectionObserver' in window) {
    var counterObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          runCounter(entry.target);
          counterObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { counterObserver.observe(el); });
  } else {
    counters.forEach(function (el) { el.textContent = formatArabic(el.getAttribute('data-count')); });
  }

  /* ---------- filters + search ---------- */
  var grid = document.getElementById('grid');
  var cards = grid ? Array.prototype.slice.call(grid.querySelectorAll('.card')) : [];
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var searchInput = document.getElementById('searchInput');
  var empty = document.getElementById('empty');
  var activeFilter = 'all';
  var query = '';

  function applyFilters() {
    var visible = 0;

    cards.forEach(function (card) {
      var catOk = activeFilter === 'all' || card.getAttribute('data-cat') === activeFilter;
      var haystack = normalize(card.getAttribute('data-search') || '');
      var textOk = !query || haystack.indexOf(query) !== -1;
      var show = catOk && textOk;

      card.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });

    if (empty) empty.classList.toggle('show', visible === 0);
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      activeFilter = chip.getAttribute('data-filter') || 'all';
      chips.forEach(function (c) {
        c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
      });
      applyFilters();
    });
  });

  if (searchInput) {
    var searchTimer;
    searchInput.addEventListener('input', function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        query = normalize(searchInput.value);
        applyFilters();
      }, 120);
    });
  }

  applyFilters();

  /* ---------- active nav ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var sections = navLinks
    .map(function (link) { return document.querySelector(link.getAttribute('href')); })
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          link.classList.toggle('active', link.getAttribute('href') === '#' + entry.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

    sections.forEach(function (section) { navObserver.observe(section); });
  }

  /* ---------- reliable deep links ---------- */
  if (window.location.hash) {
    window.addEventListener('load', function () {
      var target = document.querySelector(window.location.hash);
      if (target) {
        window.setTimeout(function () {
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
        }, 80);
      }
    });
  }

  /* ---------- lightbox ---------- */
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  var lightbox = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var lbTitle = document.getElementById('lbTitle');
  var lbDomain = document.getElementById('lbDomain');
  var lbLink = document.getElementById('lbLink');
  var lbCounter = document.getElementById('lbCounter');
  var lbClose = document.getElementById('lbClose');
  var lbPrev = document.getElementById('lbPrev');
  var lbNext = document.getElementById('lbNext');
  var current = 0;
  var lastFocused = null;

  function renderShot(index) {
    if (!shots.length) return;
    current = (index + shots.length) % shots.length;
    var btn = shots[current];
    var full = btn.getAttribute('data-full');
    var title = btn.getAttribute('data-title') || '';
    var url = btn.getAttribute('data-url') || '#';
    var img = btn.querySelector('img');

    lbImg.src = full;
    lbImg.alt = img ? img.alt : title;
    lbTitle.childNodes[0].nodeValue = title + ' ';
    lbDomain.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    lbLink.href = url;
    lbCounter.textContent = toArabicDigits(current + 1) + ' / ' + toArabicDigits(shots.length);
  }

  function openLightbox(index) {
    if (!lightbox) return;
    lastFocused = document.activeElement;
    renderShot(index);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lbClose) lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  shots.forEach(function (btn, i) {
    btn.addEventListener('click', function () { openLightbox(i); });
  });

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', function () { renderShot(current - 1); });
  if (lbNext) lbNext.addEventListener('click', function () { renderShot(current + 1); });

  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox || e.target.classList.contains('lb-stage')) closeLightbox();
    });

    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') { closeLightbox(); return; }
      if (e.key === 'ArrowLeft') { renderShot(current + 1); return; }
      if (e.key === 'ArrowRight') { renderShot(current - 1); return; }

      if (e.key === 'Tab') {
        var focusables = lightbox.querySelectorAll('button, a[href]');
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });
  }

  /* ---------- media library initialization ---------- */
  function initMediaLibrary() {
    var hub = document.getElementById('media-hub');
    if (!hub) return;

    var videos = (typeof appData !== 'undefined' && Array.isArray(appData.videos))
      ? appData.videos : [];
    var playlists = (typeof appData !== 'undefined' && Array.isArray(appData.playlists))
      ? appData.playlists : [];
    var podcasts = (typeof appData !== 'undefined' && Array.isArray(appData.podcasts))
      ? appData.podcasts : [];

    // Populate videos panel
    var videosPanel = document.getElementById('mpanel-videos');
    if (videosPanel) {
      if (videos.length) {
        videosPanel.innerHTML = '<h3>مرئيات مختارة</h3>' +
          videos.map(function (v) {
            return '<a class="video-item" href="' + (v.url || '#') + '" target="_blank" rel="noopener">' +
              '<div class="video-title">' + (v.title || 'عنوان') + '</div>' +
              '<div class="video-meta">' + (v.speaker || '') + ' · ' + (v.duration || '') + '</div>' +
            '</a>';
          }).join('');
      } else {
        videosPanel.innerHTML = '<p class="media-empty">لا توجد مرئيات مختارة بعد.</p>';
      }
    }

    // Populate playlists panel
    var playlistsPanel = document.getElementById('mpanel-playlists');
    if (playlistsPanel) {
      if (playlists.length) {
        playlistsPanel.innerHTML = '<h3>قوائم تشغيل</h3>' +
          playlists.map(function (p) {
            return '<a class="playlist-item" href="' + (p.playlistUrl || '#') + '" target="_blank" rel="noopener">' +
              '<div class="playlist-title">' + (p.title || 'عنوان') + '</div>' +
              '<div class="playlist-meta">' + (p.countLabel || '') + '</div>' +
            '</a>';
          }).join('');
      } else {
        playlistsPanel.innerHTML = '<p class="media-empty">لا توجد قوائم تشغيل.</p>';
      }
    }

    // Populate podcasts panel
    var podcastsPanel = document.getElementById('mpanel-podcasts');
    if (podcastsPanel) {
      if (podcasts.length) {
        podcastsPanel.innerHTML = '<h3>بودكاست وصوتيات</h3>' +
          podcasts.map(function (p) {
            return '<a class="podcast-item" href="' + (p.url || '#') + '" target="_blank" rel="noopener">' +
              '<div class="podcast-title">' + (p.title || 'عنوان') + '</div>' +
              '<div class="podcast-meta">' + (p.scholar || '') + '</div>' +
            '</a>';
          }).join('');
      } else {
        podcastsPanel.innerHTML = '<p class="media-empty">القريب إن شاء الله.</p>';
      }
    }

    // التبديل بين تبويبات المكتبة المرئية
    var tabs = Array.prototype.slice.call(hub.querySelectorAll('.media-tab'));
    function selectTab(tab) {
      var selected = tab.getAttribute('data-media-panel');
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      ['videos', 'playlists', 'podcasts'].forEach(function (key) {
        var panel = document.getElementById('mpanel-' + key);
        if (panel) panel.hidden = key !== selected;
      });
    }
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { selectTab(tab); });
    });
  }

  // Initialize media library when data.js is loaded
  if (typeof appData !== 'undefined') {
    initMediaLibrary();
  } else {
    window.addEventListener('load', initMediaLibrary);
  }
})();
