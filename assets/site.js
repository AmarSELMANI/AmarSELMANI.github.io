/* Mohamed Amar Selmani · portfolio · "Clean Sheet" (the simpler edition of "Contact Sheet").
 * The Halation runtime (assets/halation/halation-motion.js) does the reveals, assembly, cursor light, grain
 * and film cuts (no magnet: buttons stay put). This file adds the page's own moves:
 *   marks      red pencil circles and underlines, drawn by hand around [data-mark]
 *   table      the work carousel: prints on a light table (arrows, drag, swipe, keys), sized so the whole
 *              showcase fits one screen
 *   drawings   the service cards' animations, paused while off screen
 *   counts     numbers that count up once
 *   tabs       the services panels (deep links: services.html#mobile)
 *   inquiry    a form that opens WhatsApp or e-mail with the message ready (nothing is stored)
 *   chrome     theme (paper / safelight), phone menu
 *   language   a switch keeps the reader's place, project and tab, and replays nothing
 */
(function () {
  'use strict';

  var html = document.documentElement;
  var H = window.Halation, gsap = window.gsap, ST = window.ScrollTrigger;
  var lang = { fr: 'fr', it: 'it' }[html.lang] || 'en';

  window.HalationGlyphs.mount();
  // remembered so pages without a language of their own (the Naftal AI app) can link back to the right portfolio
  try { localStorage.setItem('pf-lang', lang); } catch (e) { /* private mode */ }
  // Links to another page of the site get Halation's film cut (a[data-cut]; browsers without
  // cross-document view transitions use it). Links to a section of this same page never do:
  // the shutter would cover the page and wait for a page load that never comes. Those are cut below.
  Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
    if (u.origin !== location.origin || /\.(png|jpe?g|webp|pdf)$/i.test(u.pathname)) return;
    if (a.hasAttribute('hreflang')) { a.removeAttribute('data-cut'); return; } // a language switch fades instead (below)
    if (u.pathname === location.pathname && u.search === location.search) a.removeAttribute('data-cut');
    else a.setAttribute('data-cut', '');
  });

  // ================================================================ language switch
  // The same page in other words: it opens at the same section, with the same project and tab, and what the
  // reader has already seen is simply there. The note is read in each page's head (window.pfSwap).
  var swap = window.pfSwap || null;
  function sections() { return Array.prototype.slice.call(document.querySelectorAll('main > section, main > div, body > footer')); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[hreflang]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var note = { to: new URL(a.href, location.href).pathname, at: Date.now(), i: 0, f: 0 };
    if (window.scrollY > 4) sections().forEach(function (s, i) {
      var b = s.getBoundingClientRect();
      if (b.height && b.top <= 80) { note.i = i; note.f = (80 - b.top) / b.height; }
    });
    var on = document.querySelector('.cap:not([hidden])'), tab = document.querySelector('[role="tab"][aria-selected="true"]');
    if (on) note.cap = +on.getAttribute('data-i');
    if (tab) note.tab = tab.getAttribute('aria-controls');
    try { sessionStorage.setItem('pf-swap', JSON.stringify(note)); } catch (err) { /* blocked */ }
  });
  // Pages are fetched ahead: the other languages once this page is idle, any other page when the pointer or
  // the finger reaches its link. It only fills the browser's cache, so it can never hold a click back.
  var ahead = {};
  function fetchAhead(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
    var key = u.origin + u.pathname + u.search, conn = navigator.connection || {};
    if (u.origin !== location.origin || u.pathname === location.pathname || ahead[key] || conn.saveData || /\.(png|jpe?g|webp|pdf)$/i.test(u.pathname)) return;
    ahead[key] = true;
    var l = document.createElement('link'); l.rel = 'prefetch'; l.href = key;
    document.head.appendChild(l);
  }
  ['pointerover', 'touchstart', 'focusin'].forEach(function (t) {
    document.addEventListener(t, function (e) { fetchAhead(e.target.closest && e.target.closest('a[href]')); }, { passive: true });
  });
  window.addEventListener('load', function () { setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll('.nav a[hreflang]'), fetchAhead); }, 600); });
  function keepPlace() {
    if (!swap || (!swap.i && !swap.f)) return;
    var s = sections()[swap.i]; if (!s) return;
    var b = s.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + b.top - 80 + swap.f * b.height, behavior: 'instant' });
  }
  // Arriving by a page cut, the first screen is already in place, so nothing moves twice: the page slides in
  // whole, then the red pencil draws its circle. Entrances still play on a first visit and further down the page.
  var nav0 = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], byCut = false;
  try { byCut = 'CSSViewTransitionRule' in window && !!document.referrer && new URL(document.referrer).origin === location.origin && (!nav0 || nav0.type === 'navigate'); } catch (e) { /* no referrer */ }
  var cutting = !!swap || byCut;
  function inPlace() {
    Array.prototype.filter.call(document.querySelectorAll('[data-reveal], [data-reveal-group], [data-assemble], [data-frame-open]'), function (el) {
      return !el.hasAttribute('data-revealed') && el.getBoundingClientRect().top < window.innerHeight * 1.1;
    }).forEach(function (el) { el.setAttribute('data-revealed', ''); });
  }
  if (cutting) keepPlace();
  // Work that can wait for the page change to end, then done one piece per frame. At once on a first visit.
  var queue = [];
  function afterCut(fn) { if (cutting) queue.push(fn); else fn(); }
  function runQueue() {
    if (!cutting) return;
    cutting = false;
    inPlace(); // whatever came on screen meanwhile stays there
    (function next() { var fn = queue.shift(); if (!fn) return; fn(); requestAnimationFrame(function () { setTimeout(next, 0); }); })();
  }
  if (cutting) {
    window.addEventListener('pagereveal', function (e) {
      if (!e.viewTransition) { setTimeout(runQueue, 60); return; }
      e.viewTransition.ready.catch(function () { /* the browser skipped the animation: the page is simply shown */ });
      e.viewTransition.finished.then(runQueue, runQueue);
    }, { once: true });
    setTimeout(runQueue, 2500);
  }
  function seen(el) { return !!swap && el.getBoundingClientRect().top < window.innerHeight * 1.1; }

  H.init({ vignette: false, after: cutting ? afterCut : null });
  var tier = H.tier, calm = tier === 'calm', full = tier === 'full';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function glyph(el, name) { var u = el.querySelector('use'); if (u) u.setAttribute('href', '#g-' + name); }

  // ================================================================ chrome
  var themeBtn = $('[data-theme-toggle]');
  function syncTheme() {
    if (!themeBtn) return;
    var dark = html.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', themeBtn.getAttribute(dark ? 'data-to-light' : 'data-to-dark'));
    glyph(themeBtn, dark ? 'sun' : 'moon');
  }
  syncTheme();
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var dark = html.getAttribute('data-theme') !== 'dark';
    H.cut(function () {
      html.setAttribute('data-theme', dark ? 'dark' : 'light');
      if (dark) html.removeAttribute('data-tint'); else html.setAttribute('data-tint', 'selmani');
      try { localStorage.setItem('pf-theme', dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
      syncTheme();
    });
  });

  var menu = $('#menu'), openBtn = $('[data-menu-open]');
  if (menu && openBtn && menu.showModal) {
    openBtn.addEventListener('click', function () { menu.showModal(); });
    menu.addEventListener('click', function (e) {
      if (e.target === menu || e.target.closest('[data-menu-close]') || e.target.closest('a')) menu.close();
    });
  }

  // ================================================================ section links: a film cut, not a long scroll
  // Work, About, Contact and Back to top in the nav, the phone menu and the footer point at sections of the
  // same page. They cover the screen, jump to the section and open on it, like a cut between pages.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.nav a[href*="#"], .menu a[href*="#"], footer a[href*="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var u; try { u = new URL(a.href, location.href); } catch (err) { return; }
    if (u.origin !== location.origin || u.pathname !== location.pathname || u.search !== location.search || !u.hash) return;
    var id = decodeURIComponent(u.hash.slice(1));
    var target = id === 'top' ? null : document.getElementById(id);
    if (id !== 'top' && !target) return;
    e.preventDefault();
    H.cut(function () {
      // jump while the screen is black; smooth scrolling off for that instant so nothing can animate it back
      var smooth = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
      html.style.scrollBehavior = smooth;
      try { history.pushState(null, '', u.hash); } catch (err) { /* file:// */ }
    });
  });

  // ================================================================ marks: red pencil, drawn by hand
  var SVGNS = 'http://www.w3.org/2000/svg';
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  // Catmull-Rom through the points, written as cubic Béziers
  function smooth(p) {
    var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += ' C' + (b[0] + (c[0] - a[0]) / 6).toFixed(1) + ' ' + (b[1] + (c[1] - a[1]) / 6).toFixed(1) + ' ' +
        (c[0] - (e[0] - b[0]) / 6).toFixed(1) + ' ' + (c[1] - (e[1] - b[1]) / 6).toFixed(1) + ' ' + c[0].toFixed(1) + ' ' + c[1].toFixed(1);
    }
    return d;
  }
  // a loose loop around a box: starts top-left, goes a little past one turn and spirals out so the ends don't meet
  function loop(x, y, w, h, r, tight) {
    var cx = x + w / 2, cy = y + h / 2;
    // text boxes include the line's leading, so the loop hugs the glyphs rather than the box
    var rx = w / 2 + (tight ? 2 : Math.max(8, h * 0.16)), ry = tight ? h / 2 + 2 : Math.max(h * 0.42, 12);
    var a0 = -Math.PI * 0.68 + (r() - 0.5) * 0.35, turn = 1.1 + r() * 0.08, tilt = (r() - 0.5) * 0.1;
    var f1 = r() * 6.28, f2 = r() * 6.28, n = 40, pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, ang = a0 + t * turn * 2 * Math.PI;
      var k = 1 + 0.035 * Math.sin(3 * ang + f1) + 0.02 * Math.sin(5 * ang + f2) + t * 0.08;
      var px = Math.cos(ang) * rx * k, py = Math.sin(ang) * ry * k;
      pts.push([cx + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt)]);
    }
    return [smooth(pts)];
  }
  // one stroke under each line of text, with a small upward flick at the end of the last one
  function under(rects, r) {
    return rects.map(function (b, i) {
      var y = b.y + b.h * 0.94, x0 = b.x - 3, x1 = b.x + b.w + 4, pts = [];
      for (var j = 0; j <= 6; j++) pts.push([x0 + (x1 - x0) * j / 6, y + (r() - 0.5) * 3.2 + Math.sin(j) * 1.2]);
      if (i === rects.length - 1) pts.push([x1 + 6, y - 7 - r() * 4]);
      return smooth(pts);
    });
  }
  function lineRects(el, host) {
    var hb = host.getBoundingClientRect(), out = [];
    var range = document.createRange(); range.selectNodeContents(el);
    var list = range.getClientRects();
    for (var i = 0; i < list.length; i++) {
      var b = list[i]; if (b.width < 2) continue;
      var last = out[out.length - 1];
      if (last && Math.abs(last.y - (b.top - hb.top)) < 4) { last.w = b.right - hb.left - last.x; continue; } // same line
      out.push({ x: b.left - hb.left, y: b.top - hb.top, w: b.width, h: b.height });
    }
    return out;
  }
  function drawMark(el, animate) {
    if (!el.getClientRects().length) return false;
    // measure against the nearest block box: an inline parent that wraps onto two lines skews absolute positions
    var host = el.parentElement;
    while (host.parentElement && getComputedStyle(host).display === 'inline') host = host.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    if (el._svg) el._svg.remove();
    var r = rng(hash((el.textContent || el.className) + (el.getAttribute('data-mark') || '')));
    var kind = el.getAttribute('data-mark'), paths;
    if (kind === 'underline') paths = under(lineRects(el, host), r);
    else {
      var hb = host.getBoundingClientRect(), b = el.getBoundingClientRect();
      paths = loop(b.left - hb.left, b.top - hb.top, b.width, b.height, r, el.classList.contains('mark--box'));
    }
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'mark-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', host.offsetWidth); svg.setAttribute('height', host.offsetHeight);
    var drawn = [];
    paths.forEach(function (d) {
      ['mark-svg__main', 'mark-svg__ghost'].forEach(function (cls, k) {
        var p = document.createElementNS(SVGNS, 'path');
        p.setAttribute('class', cls);
        p.setAttribute('d', d);
        if (k) p.setAttribute('transform', 'translate(1.2 0.9)');
        svg.appendChild(p);
        drawn.push(p);
      });
    });
    host.appendChild(svg);
    el._svg = svg;
    if (animate && gsap && !calm) {
      var at = 0;
      for (var i = 0; i < drawn.length; i += 2) {
        var len = drawn[i].getTotalLength(), dur = Math.min(0.9, 0.35 + len / 1400);
        [drawn[i], drawn[i + 1]].forEach(function (p) { p.style.strokeDasharray = len + 2; p.style.strokeDashoffset = len + 2; });
        gsap.to([drawn[i], drawn[i + 1]], { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut', delay: at });
        at += dur * 0.85;
      }
    }
    return true;
  }
  var marks = $$('[data-mark]');
  function watchMarks() {
    marks.forEach(function (el) {
      if (el.closest('.cap, [role="tabpanel"]')) return; // drawn when shown
      var inHero = !!el.closest('.hero');
      // marks inside something that develops in (a rising print, a frame) wait for it to settle, or they'd be measured mid-move
      var settling = el.closest('[data-reveal], [data-reveal-group]') && !inHero ? 1500 : 520;
      var go = function () { setTimeout(function () { el._drawn = drawMark(el, true); }, inHero ? (byCut ? 120 : 950) : settling); };
      if (calm || !ST || el._svg) { el._drawn = drawMark(el, false); return; }
      ST.create({ trigger: el, start: 'top bottom-=48', once: true, onEnter: go });
    });
  }
  function redrawMarks() { marks.forEach(function (el) { if (el._drawn || el._svg) el._drawn = drawMark(el, false); }); }
  var rT = 0;
  window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(redrawMarks, 180); });
  if (swap) marks.filter(function (el) { return !el.closest('.cap, [role="tabpanel"]') && seen(el); }).forEach(function (el) { el._drawn = drawMark(el, false); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { afterCut(function () { watchMarks(); redrawMarks(); }); });
  else afterCut(watchMarks);
  // hovering a circled word in a heading redraws it
  marks.forEach(function (el) {
    if (el.getAttribute('data-mark') !== 'circle' || !full || el.closest('.cap, .frame')) return;
    el.addEventListener('pointerenter', function () { if (el._drawn) drawMark(el, true); });
  });

  // ================================================================ light table (work carousel)
  var stage = $('[data-table]');
  if (stage) (function () {
    var prints = $$('.print', stage), n = prints.length, cur = swap && swap.cap < n ? swap.cap : 0, rel = prints.map(function (_, i) { return i; });
    var caps = $$('.cap'), status = $('[data-table-status]'), titles = JSON.parse(stage.getAttribute('data-of') || '[]');
    if (cur) rel = prints.map(function (_, i) { return relOf(i); });
    var base = [-1.6, 1.2, -0.9, 1.7], SIDE = 0.78, opening = true;
    stage.classList.add('is-live');
    function relOf(i) { var r = ((i - cur) % n + n) % n; return r > n / 2 ? r - n : r; }
    function geom() {
      var pw = prints[0].offsetWidth, W = stage.clientWidth;
      return { pw: pw, gap: Math.max(16, W * 0.03), spacing: pw * 0.5 + pw * SIDE * 0.5 + Math.max(16, W * 0.03) };
    }
    function place(animate, dir) {
      var G = geom();
      var h = Math.max.apply(null, prints.map(function (p) { return p.offsetHeight; }));
      stage.style.height = Math.round(h * 1.04) + 'px';
      if (section) section.style.setProperty('--stage-mid', Math.round(stage.offsetTop + stage.offsetHeight / 2) + 'px');
      prints.forEach(function (p, i) {
        var r = relOf(i), was = rel[i], hidden = Math.abs(r) >= 2;
        var x = hidden ? (dir > 0 ? -2 : 2) * G.spacing : r * G.spacing;
        var vars = { xPercent: -50, x: x, scale: r === 0 ? 1 : SIDE, rotation: r === 0 ? 0 : base[i % 4] + r * 1.4, yPercent: r === 0 ? 0 : 4, opacity: hidden ? 0 : 1, zIndex: r === 0 ? 3 : hidden ? 1 : 2 };
        p.setAttribute('aria-hidden', String(r !== 0));
        p.tabIndex = r === 0 ? 0 : -1;
        if (!animate || calm || !gsap) { if (gsap) gsap.set(p, vars); else p.style.transform = 'translateX(-50%) translateX(' + x + 'px) scale(' + vars.scale + ')'; rel[i] = r; return; }
        if (Math.abs(was) >= 2 && !hidden) gsap.set(p, { x: (r > 0 ? 2 : -2) * G.spacing, opacity: 0 });
        gsap.to(p, Object.assign({ duration: full ? 0.75 : 0.55, ease: 'power3.out', overwrite: true }, vars));
        rel[i] = r;
      });
    }
    function caption() {
      caps.forEach(function (c) {
        var on = +c.getAttribute('data-i') === cur;
        if (on === !c.hidden) return;
        c.hidden = !on;
        if (on) {
          var m = $('[data-mark]', c); if (m) setTimeout(function () { m._drawn = drawMark(m, true); }, calm ? 0 : 220);
          if (gsap && !calm && !opening) gsap.fromTo(c, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
        }
      });
      if (status && titles.length) status.textContent = { en: 'Project ', fr: 'Projet ', it: 'Progetto ' }[lang] + (cur + 1) + { en: ' of ', fr: ' sur ', it: ' di ' }[lang] + n + (lang === 'fr' ? ' : ' : ': ') + titles[cur];
    }
    function go(to, dir) { cur = (to % n + n) % n; place(true, dir); caption(); }
    function step(d) { go(cur + d, d); }
    $('[data-prev]').addEventListener('click', function () { step(-1); });
    $('[data-next]').addEventListener('click', function () { step(1); });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });
    // drag / swipe
    var sx = 0, sy = 0, dx = 0, down = false, dragging = false, moved = false, G0 = null;
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      down = true; dragging = false; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; G0 = geom();
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      dx = e.clientX - sx;
      if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - sy)) { dragging = true; stage.classList.add('is-dragging'); }
      if (dragging && gsap && !calm) prints.forEach(function (p, i) { var r = rel[i]; if (Math.abs(r) < 2) gsap.set(p, { x: r * G0.spacing + dx * 0.6 }); });
    }, { passive: true });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; stage.classList.remove('is-dragging');
      if (dragging) { moved = true; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); else place(true, 0); }
      dragging = false;
    });
    // a click on a side print brings it to the centre; a click on the centre one opens the demo
    stage.addEventListener('click', function (e) {
      var p = e.target.closest('.print'); if (!p) return;
      if (moved) { e.preventDefault(); moved = false; return; }
      var i = +p.getAttribute('data-i');
      if (i !== cur) { e.preventDefault(); go(i, relOf(i) > 0 ? 1 : -1); }
    });
    // one screen: the title, the print and its caption fit under the nav, so the print takes the height left
    var section = stage.closest('.table'), head = $('.table__head', section), bar = $('.table__bar', section), navEl = $('[data-nav]');
    var lastW = 0, lastH = 0;
    function fit(force) {
      var vw = window.innerWidth, vh = window.innerHeight;
      // on phones the address bar coming and going is not a reason to resize the prints
      if (!force && vw === lastW && Math.abs(vh - lastH) < 120) return;
      lastW = vw; lastH = vh;
      var navH = navEl ? navEl.offsetHeight : 0;
      html.style.setProperty('--nav-h', navH + 'px');
      // room for the tallest caption, so the prints keep their size from one project to the next
      var shown = caps.filter(function (c) { return !c.hidden; })[0], capH = 0;
      // all shown at once and read together: one layout instead of one per caption
      var shownH = shown ? shown.offsetHeight : 0, was = caps.map(function (c) { return c.hidden; });
      caps.forEach(function (c) { c.style.position = 'absolute'; c.style.insetInline = '0'; c.hidden = false; });
      caps.forEach(function (c) { capH = Math.max(capH, c.offsetHeight); });
      caps.forEach(function (c, i) { c.style.position = ''; c.style.insetInline = ''; c.hidden = was[i]; });
      var px = function (el, prop) { return parseFloat(getComputedStyle(el)[prop]) || 0; };
      var chrome = navH + px(section, 'paddingTop') + px(section, 'paddingBottom') + head.offsetHeight + px(head, 'marginBottom')
        + px(bar, 'marginTop') + bar.offsetHeight - shownH + capH;
      // a print is a 16:10 screen plus its bar and mat: height = 0.625 × width + a constant; the stage adds 4%
      var p = prints[0], k = p.offsetHeight - 0.625 * p.offsetWidth;
      var w = ((vh - chrome) / 1.04 - k) / 0.625;
      w = Math.min(w, vw * 0.84, 864);
      stage.style.setProperty('--print-w', Math.round(Math.max(w, Math.min(260, vw * 0.84))) + 'px');
    }
    window.addEventListener('resize', function () { fit(false); place(false, 0); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(true); place(false, 0); });
    fit(true); place(false, 0); caption(); opening = false;
    // the first caption's frame number is circled when the table comes into view
    var firstMark = $('.cap:not([hidden]) [data-mark]');
    if (firstMark) {
      if (calm || !ST) firstMark._drawn = drawMark(firstMark, false);
      else ST.create({ trigger: stage, start: 'top 70%', once: true, onEnter: function () { setTimeout(function () { firstMark._drawn = drawMark(firstMark, true); }, 400); } });
    }
  })();

  // ================================================================ service drawings: they play only while their card is on screen
  if ('IntersectionObserver' in window) {
    var artIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.closest('.card').classList.toggle('is-off', !e.isIntersecting); });
    }, { threshold: 0.15 });
    $$('.card .art').forEach(function (a) { artIO.observe(a); });
  }

  // the glows behind the sections drift only while their section is on screen
  if ('IntersectionObserver' in window) {
    var glowIO = new IntersectionObserver(function (entries) { entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); }); });
    $$('.h-ambient').forEach(function (a) { glowIO.observe(a); });
  }

  // ================================================================ counts
  // thousands separated the way the page's language writes them (1,250,000 / 1 250 000 / 1.250.000)
  var fmt = function (v) { return Math.round(v).toLocaleString({ en: 'en-US', fr: 'fr-FR', it: 'it-IT' }[lang]).replace(/\s/g, ' '); };
  $$('[data-count]').forEach(function (el) {
    var to = +el.getAttribute('data-count');
    el.textContent = fmt(to);
    if (calm || !gsap || !ST) return;
    afterCut(function () {
      if ((swap || byCut) && el.getBoundingClientRect().top < window.innerHeight) return; // already read
      el.textContent = '0';
      ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () {
        var o = { v: 0 };
        gsap.to(o, { v: to, duration: 1.4, ease: 'power3.out', delay: 0.25, onUpdate: function () { el.textContent = fmt(o.v); } });
      } });
    });
  });

  // ================================================================ price list toggle (services page)
  var curBox = $('[data-currency]');
  if (curBox) (function () {
    var btns = $$('button[data-cur]', curBox);
    function set(cur, save, animate) {
      html.setAttribute('data-cur', cur);
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cur') === cur)); });
      if (save) { try { localStorage.setItem('pf-cur', cur); } catch (e) { /* private mode */ } }
      if (animate && gsap && !calm) {
        var shown = $$('.panel:not([hidden]) .cur-' + cur + ' .price__v');
        gsap.fromTo(shown, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'all' });
      }
    }
    set(html.getAttribute('data-cur') === 'dzd' ? 'dzd' : 'eur', false, false);
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.getAttribute('data-cur'), true, true); }); });
  })();

  // ================================================================ tabs (services page)
  var tablist = $('[data-tabs]');
  if (tablist) (function () {
    var tabs = $$('[role="tab"]', tablist);
    function select(tab, focus, animate) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        if (on === !panel.hidden) return;
        panel.hidden = !on;
        if (on && animate && gsap && !calm) {
          gsap.fromTo(panel, full ? { clipPath: 'inset(0 0 0 100%)' } : { autoAlpha: 0, y: 16 },
            full ? { clipPath: 'inset(0 0 0 0%)', duration: 0.55, ease: 'power4.inOut', clearProps: 'clipPath' } : { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power3.out', clearProps: 'all' });
        }
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t, false, true); try { history.replaceState(null, '', '#' + t.getAttribute('aria-controls')); } catch (e) { /* file:// */ } });
      t.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (j === null) return;
        e.preventDefault(); select(tabs[(j + tabs.length) % tabs.length], true, true);
      });
    });
    function fromHash() {
      var id = (location.hash || '').slice(1), t = id && $('[role="tab"][aria-controls="' + id + '"]', tablist);
      if (t) { select(t, false, false); setTimeout(function () { tablist.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }, 60); }
    }
    var kept = swap && swap.tab && $('[role="tab"][aria-controls="' + swap.tab + '"]', tablist);
    if (kept) select(kept, false, false); else fromHash();
    window.addEventListener('hashchange', fromHash);
  })();

  // ================================================================ inquiry form -> WhatsApp / e-mail
  $$('[data-inquiry]').forEach(function (form) {
    var chips = $$('[data-need]', form), msg = form.elements.message, err = $('.h-field__error', form), last = 'wa';
    chips.forEach(function (c) { c.addEventListener('click', function () { c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); }); });
    $$('[data-send]', form).forEach(function (b) { b.addEventListener('click', function () { last = b.getAttribute('data-send'); }); });
    msg.addEventListener('input', function () { if (msg.value.trim()) { err.hidden = true; msg.removeAttribute('aria-invalid'); } });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var via = (e.submitter && e.submitter.getAttribute('data-send')) || last;
      var text = msg.value.trim();
      if (!text) { err.hidden = false; msg.setAttribute('aria-invalid', 'true'); msg.focus(); return; }
      var name = form.elements.name.value.trim();
      var needs = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(function (c) { return c.getAttribute('data-need'); });
      if (form.hasAttribute('data-lower')) needs = needs.map(function (s) { return s.charAt(0).toLowerCase() + s.slice(1); });
      var body = form.getAttribute('data-t-hello') +
        (name ? form.getAttribute('data-t-name').replace('{name}', name) : '') +
        (needs.length ? form.getAttribute('data-t-needs').replace('{needs}', needs.join(', ')) : '') + '\n\n' + text;
      if (via === 'mail') location.href = 'mailto:' + form.getAttribute('data-email') + '?subject=' + encodeURIComponent(form.getAttribute('data-subject')) + '&body=' + encodeURIComponent(body);
      else window.open('https://wa.me/' + form.getAttribute('data-wa') + '?text=' + encodeURIComponent(body), '_blank', 'noopener');
    });
  });

  if (swap) {
    keepPlace();
    var keptAt = window.scrollY; // once the reader has moved, the page never pulls them back
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (Math.abs(window.scrollY - keptAt) < 2) keepPlace(); });
    setTimeout(function () { html.classList.remove('pf-swap'); }, 1500);
  }
})();
