/* Halation 3 */
/*! Halation motion runtime 3.0.0. No dependencies. vendor/lenis.min.js is optional: with it the wheel glides.
 *
 *   <script src="lenis.min.js"></script>          optional, before this file
 *   <script src="halation-motion.js"></script>
 *   <script>Halation.init();</script>
 *
 * Everything is declared in HTML:
 *   <html data-screens>          the page glides, and when it stops between two screens it eases to a complete one
 *   .h-screen                    one complete screen; the fit engine keeps its content on it
 *   .h-act[data-act]             a scroll scene: aperture | traverse | turntable | slats | through. One kind per site
 *   .h-sheets                    a group of screens that slide over each other like paper
 *   .h-scene + .h-scene__step    a story told in steps on one stage ([data-step-media="n"] swaps the image)
 *   data-reveal                  on an image: the philosophy's own entrance. On a headline: its way of setting words.
 *                                data-reveal="tiles" asks for a given one. Nothing else needs it: the rest is simply there
 *   data-depth="-1..1"           a layer that drifts a little as its screen passes
 *   [data-menu-open="id"]        opens <dialog class="h-menu" id="id">; [data-menu-close] closes it
 *   [data-video-controls]        pause and mute buttons for the video beside it; [data-video="play|sound"]
 *   data-motion-toggle           a <button> that pauses the grain and every [data-ambient-video] (WCAG 2.2.2)
 *   data-pager                   an empty <nav class="h-pager"> becomes one dot per screen
 *   .h-gallery                   [data-gallery="prev|next"] buttons step the rail; a mouse can drag it
 *   data-nav                     gets .is-scrolled, and takes the theme and field of the screen beneath it
 *   a[data-cut]                  the philosophy's film cut to another page (browsers without View Transitions)
 *
 * Tiers: full (mouse), touch (phones: transforms and opacity, shorter), calm (reduced motion: no entrances, no glide,
 * scroll scenes cut between their complete states instead of moving).
 */
(function (root, factory) {
  // The global is always set: Vite serves this file as an ES module, where `module` does not exist.
  root.Halation = factory();
  if (typeof module === 'object' && module.exports) module.exports = root.Halation;
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
  'use strict';

  var VERSION = '3.0.0';
  var FIT_STEPS = [0.94, 0.88, 0.82, 0.76];
  var state = { tier: 'full', forced: null, opts: {}, cleanups: [], started: false, fit: [], lenis: null, targets: [], stops: [], acts: [], depths: [], current: -1 };
  var doc = typeof document !== 'undefined' ? document : null;
  var html = doc ? doc.documentElement : null;

  // ------------------------------------------------------------------ helpers
  function mq(q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; }
  function num(v, d) { var f = parseFloat(v); return isFinite(f) ? f : d; }
  function cssVar(el, name) { return getComputedStyle(el).getPropertyValue(name).trim(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function part(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || doc).querySelectorAll(sel)); }
  function on(el, type, fn, opt) { el.addEventListener(type, fn, opt); state.cleanups.push(function () { el.removeEventListener(type, fn, opt); }); }
  function later(fn) { state.cleanups.push(fn); }
  function make(tag, cls, css) { var e = doc.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; e.setAttribute('aria-hidden', 'true'); return e; }
  var session = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* blocked */ } },
    del: function (k) { try { sessionStorage.removeItem(k); } catch (e) { /* blocked */ } },
  };
  function cssEase(name) { return (html && cssVar(html, '--ease-' + name)) || 'ease-out'; }
  function calm() { return state.tier === 'calm'; }
  function touch() { return state.tier === 'touch'; }

  /** Motion settings for an element, from the philosophy and intensity in its scope, adjusted for the tier. Times in ms. */
  function look(el) {
    var cs = getComputedStyle(el || html);
    var g = function (n) { return cs.getPropertyValue(n).trim(); };
    var ms = function (n, d) { var v = g(n); return v ? num(v, d) * (/[^m]s$/.test(v) ? 1000 : 1) : d; };
    var tF = touch() ? num(g('--touch-duration'), 0.75) : 1, dF = touch() ? num(g('--touch-distance'), 0.6) : 1;
    return {
      reveal: ms('--m-reveal', 1000) * tF, stagger: ms('--m-stagger', 80) * tF, transition: ms('--m-transition', 600) * tF, hold: ms('--m-hold', 0),
      distance: num(g('--m-distance'), 16) * num(g('--int-motion'), 1) * dF,
      enter: g('--ease-' + (g('--m-enter') || 'develop')) || 'ease-out',
      move: g('--ease-' + (g('--m-move') || 'dolly')) || 'ease-in-out',
      cut: g('--m-cut') || 'fade', entrance: g('--m-entrance') || 'none', words: g('--m-words') || 'still',
      rtl: cs.direction === 'rtl',
    };
  }

  // ------------------------------------------------------------------ tiers
  function detectTier() {
    if (state.forced) return state.forced;
    if (mq('(prefers-reduced-motion: reduce)').matches) return 'calm';
    var n = navigator, conn = n.connection || {};
    var lowEnd = (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (n.deviceMemory && n.deviceMemory <= 2) || conn.saveData;
    if (mq('(hover: none), (pointer: coarse)').matches || mq('(max-width: 767px)').matches || lowEnd) return 'touch';
    return 'full';
  }
  function applyTier() { state.tier = detectTier(); html.setAttribute('data-tier', state.tier); }

  // ------------------------------------------------------------------ entrances: how each philosophy shows an image
  // Covers are laid over the image and moved away, so on phones everything is a transform. `f` gives: el (the frame), media
  // (what is inside it), c (look), add (a cover that is removed at the end), go (animate, collected so the end is known).
  var REG = false;
  function registerProps() {
    if (REG || !window.CSS || !CSS.registerProperty) return; REG = true;
    ['--fx-cut', '--fx-soak'].forEach(function (n) { try { CSS.registerProperty({ name: n, syntax: '<number>', inherits: false, initialValue: '1' }); } catch (e) { /* already registered */ } });
  }
  var ENTER = {
    // Sanctuary: blinds turning, top to bottom.
    blinds: function (f) {
      var n = touch() ? 7 : 11, h = 100 / n;
      for (var i = 0; i < n; i++) f.go(f.add('top:' + i * h + '%;height:' + (h + 0.3) + '%;left:0;right:0;transform-origin:50% 0'), [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: f.c.reveal * 0.72, delay: (i / n) * f.c.reveal * 0.38, easing: f.c.move });
    },
    // Riviera: two louvred shutters swing open.
    shutters: function (f) {
      f.el.style.perspective = '1400px'; f.end(function () { f.el.style.perspective = ''; });
      [['left:0', '0 50%', 'rotateY(-104deg)'], ['right:0', '100% 50%', 'rotateY(104deg)']].forEach(function (s) {
        f.go(f.add('top:0;bottom:0;width:50.2%;' + s[0] + ';transform-origin:' + s[1] + ';background:repeating-linear-gradient(to bottom, color-mix(in oklab, var(--key) 84%, var(--void)) 0 2px, var(--key) 2px 15px)'), [{ transform: 'rotateY(0deg)' }, { transform: s[2] }], { duration: f.c.reveal, delay: 120, easing: f.c.move });
      });
    },
    // Couture: the cloth is cut on the bias and the two halves slip apart.
    shears: function (f) {
      f.go(f.add('inset:0;clip-path:polygon(0 0, 100% 0, 0 100%)'), [{ transform: 'none' }, { transform: 'translate(-51%, -51%)' }], { duration: f.c.reveal, delay: 80, easing: f.c.move });
      f.go(f.add('inset:0;clip-path:polygon(100% 0, 100% 100%, 0 100%)'), [{ transform: 'none' }, { transform: 'translate(51%, 51%)' }], { duration: f.c.reveal, delay: 80, easing: f.c.move });
    },
    // Estate: engraver's lines that thin out until the picture is whole.
    engrave: function (f) {
      if (touch() || !REG) return ENTER.blinds(f);
      var o = f.add('inset:0;-webkit-mask-image:repeating-linear-gradient(-32deg, #000 0 calc(var(--fx-cut) * 9px), transparent calc(var(--fx-cut) * 9px + 0.6px) 9px);mask-image:repeating-linear-gradient(-32deg, #000 0 calc(var(--fx-cut) * 9px), transparent calc(var(--fx-cut) * 9px + 0.6px) 9px)');
      f.go(o, [{ '--fx-cut': 1 }, { '--fx-cut': 0 }], { duration: f.c.reveal, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' });
    },
    // Maison: a drawer slides out.
    drawer: function (f) {
      f.bare(); if (!f.media) return;
      f.go(f.media, [{ transform: 'translateX(' + (f.c.rtl ? -101 : 101) + '%)' }, { transform: 'none' }], { duration: f.c.reveal, easing: f.c.enter });
    },
    // Concrete: a slit of light runs down the wall, then the wall opens.
    slit: function (f) {
      var a = f.c.reveal * 0.42, b = f.c.reveal * 0.7;
      f.go(f.add('top:0;bottom:0;left:0;width:50.1%'), [{ transform: 'none' }, { transform: 'translateX(-101%)' }], { duration: b, delay: a, easing: f.c.move });
      f.go(f.add('top:0;bottom:0;right:0;width:50.1%'), [{ transform: 'none' }, { transform: 'translateX(101%)' }], { duration: b, delay: a, easing: f.c.move });
      var l = f.add('top:0;bottom:0;left:50%;width:4px;margin-left:-2px;background:white;transform-origin:50% 0');
      f.go(l, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: a, easing: f.c.enter });
      f.go(l, [{ opacity: 1 }, { opacity: 0 }], { duration: b * 0.5, delay: a, easing: 'linear' });
    },
    // Swiss: the picture is set module by module on the grid.
    modules: function (f) {
      var X = f.wide ? 6 : 4, Y = f.wide ? 4 : 5, step = f.c.reveal / (X + Y);
      for (var y = 0; y < Y; y++) for (var x = 0; x < X; x++) f.go(f.add(f.cell(x, y, X, Y)), [{ opacity: 1 }, { opacity: 1, offset: 0.999 }, { opacity: 0 }], { duration: step * (1 + (f.c.rtl ? X - 1 - x : x) + y) });
    },
    // Riso: two ink layers slide into register, then print.
    register: function (f) {
      f.bare(); if (!f.media || !f.media.cloneNode) return;
      var img = f.media.tagName === 'IMG' ? f.media : f.media.querySelector && f.media.querySelector('img'); if (!img) return ENTER.modules(f);
      [['--key', -5, -3], ['--fill', 4.5, 4]].forEach(function (k, i) {
        var o = f.add('inset:0;isolation:isolate;mix-blend-mode:multiply;overflow:hidden;background:var(' + k[0] + ')');
        var pic = img.cloneNode(false); pic.removeAttribute('id'); pic.removeAttribute('data-reveal'); pic.alt = ''; pic.loading = 'eager';
        pic.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.25);mix-blend-mode:screen;transform:none;opacity:1';
        o.appendChild(pic);
        f.go(o, [{ transform: 'translate(' + k[1] * 3 + '%,' + k[2] * 3 + '%)' }, { transform: 'translate(' + k[1] + '%,' + k[2] + '%)', offset: 0.45 }, { transform: 'none' }], { duration: f.c.reveal, delay: i * f.c.stagger, easing: f.c.enter });
      });
      f.go(f.media, [{ opacity: 0 }, { opacity: 0, offset: 0.98 }, { opacity: 1 }], { duration: f.c.reveal + f.c.stagger });
    },
    // Bauhaus: a compass draws a circle, and the circle opens.
    compass: function (f) {
      f.go(f.el, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(26% at 50% 50%)', offset: 0.42, easing: f.c.move }, { clipPath: 'circle(26% at 50% 50%)', offset: 0.55, easing: f.c.move }, { clipPath: 'circle(76% at 50% 50%)' }], { duration: f.c.reveal * 1.25, easing: f.c.enter });
    },
    // Zellige: the tiles leave one by one, from the center.
    tiles: function (f) {
      var X = f.wide ? (touch() ? 6 : 10) : 4, Y = Math.max(2, Math.round(X * f.h / f.w)); if (X * Y > 72) Y = Math.floor(72 / X);
      for (var y = 0; y < Y; y++) for (var x = 0; x < X; x++) {
        var d = Math.hypot(x + 0.5 - X / 2, y + 0.5 - Y / 2) / Math.hypot(X / 2, Y / 2);
        f.go(f.add(f.cell(x, y, X, Y)), [{ transform: 'none' }, { transform: 'rotate(45deg) scale(0)' }], { duration: f.c.reveal * 0.5, delay: d * f.c.reveal * 0.6, easing: f.c.move });
      }
    },
    // Sahara: the shadow of a dune passes, and what it leaves is lit.
    shadow: function (f) {
      var s = f.c.rtl ? -1 : 1, r = f.c.rtl ? 'border-radius:0 50% 50% 0 / 0 60% 40% 0' : 'border-radius:50% 0 0 50% / 60% 0 0 40%', side = f.c.rtl ? 'right:-10%' : 'left:-10%';
      var end = 'translateX(' + 118 * s + '%)';
      f.go(f.add('top:-20%;bottom:-20%;width:150%;background:color-mix(in oklab, var(--void) 46%, transparent);' + side + ';' + r), [{ transform: 'translateX(' + -14 * s + '%)' }, { transform: end }], { duration: f.c.reveal, delay: f.c.reveal * 0.08, easing: f.c.enter });
      f.go(f.add('top:-20%;bottom:-20%;width:150%;' + side + ';' + r), [{ transform: 'none' }, { transform: end }], { duration: f.c.reveal * 0.94, easing: f.c.enter });
    },
    // Ma: ink soaking into paper, from three drops.
    soak: function (f) {
      f.bare(); if (!f.media) return;
      if (!REG) { f.go(f.media, [{ opacity: 0 }, { opacity: 1 }], { duration: f.c.reveal * 0.6, easing: f.c.enter }); return; }
      var drop = function (x, y, k, soft) { return 'radial-gradient(circle at ' + x + ' ' + y + ', #000 calc(var(--fx-soak) * ' + k + '% - ' + soft + '%), transparent calc(var(--fx-soak) * ' + k + '%))'; };
      var m = (touch() ? [drop('34%', '58%', 175, 38)] : [drop('30%', '62%', 165, 30), drop('68%', '30%', 120, 22), drop('78%', '80%', 90, 16)]).join(',');
      f.media.style.webkitMaskImage = m; f.media.style.maskImage = m;
      f.end(function () { f.media.style.removeProperty('-webkit-mask-image'); f.media.style.removeProperty('mask-image'); });
      f.go(f.media, [{ '--fx-soak': 0 }, { '--fx-soak': 1 }], { duration: f.c.reveal, easing: f.c.enter });
    },
    // Verdant: rows come up at their own speed.
    sprout: function (f) {
      var n = f.wide ? 9 : 6, w = 100 / n, late = [0.1, 0.34, 0, 0.22, 0.42, 0.06, 0.3, 0.16, 0.38];
      for (var i = 0; i < n; i++) f.go(f.add('top:0;height:calc(100% + 3rem);left:' + i * w + '%;width:' + (w + 0.2) + '%;border-radius:0 0 50% 50% / 0 0 2.5rem 2.5rem'), [{ transform: 'none' }, { transform: 'translateY(-102%)' }], { duration: f.c.reveal * 0.72, delay: late[i % 9] * f.c.reveal * 0.7, easing: f.c.move });
    },
  };
  /** Prepares an entrance (the image is covered at once) and returns the function that plays it. */
  function enter(el, name) {
    var kind = ENTER[name]; if (!kind || !el.animate) return function () {};
    var anims = [], bits = [], ends = [], w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return function () {};
    var pos = getComputedStyle(el), had = { position: el.style.position, overflow: el.style.overflow };
    if (pos.position === 'static') el.style.position = 'relative';
    if (pos.overflow === 'visible' && el.tagName !== 'IMG') el.style.overflow = 'hidden';
    var f = {
      el: el, w: w, h: h, wide: w >= h * 1.05, c: look(el),
      media: el.querySelector(':scope > img, :scope > video, :scope > picture, :scope > canvas, :scope > svg, :scope > .h-screen__art'),
      add: function (css) { var b = make('span', 'h-fx', css); el.appendChild(b); bits.push(b); return b; },
      cell: function (x, y, X, Y) { return 'left:' + (x * 100) / X + '%;top:' + (y * 100) / Y + '%;width:' + (100 / X + 0.25) + '%;height:' + (100 / Y + 0.25) + '%'; },
      go: function (node, frames, o) { o.fill = 'both'; var a = node.animate(frames, o); a.pause(); anims.push(a); return a; },
      bare: function () { var b = el.style.background; el.style.background = 'transparent'; ends.push(function () { el.style.background = b; }); },
      end: function (fn) { ends.push(fn); },
    };
    kind(f);
    var clean = function () {
      anims.forEach(function (a) { a.cancel(); }); bits.forEach(function (b) { b.remove(); }); ends.forEach(function (fn) { fn(); });
      el.style.position = had.position; el.style.overflow = had.overflow; anims = bits = ends = [];
    };
    later(clean);
    return function () {
      anims.forEach(function (a) { a.play(); });
      Promise.all(anims.map(function (a) { return a.finished; })).then(clean, function () {});
    };
  }

  // ------------------------------------------------------------------ words: how a headline is set
  // rise: its lines come up from behind a mask. print: it is set in the reading direction. still: it is simply there.
  // Words are wrapped, never lines, so the text reflows and Arabic stays joined. The same text nodes go back at the end.
  function wrapWords(el) {
    var inner = [];
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) return walk(n);
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        var frag = doc.createDocumentFragment(), made = [];
        n.textContent.split(/(\s+)/).forEach(function (t) {
          if (!t) return;
          var x;
          if (/^\s+$/.test(t)) x = doc.createTextNode(t);
          else { x = doc.createElement('span'); x.className = 'h-w'; var i = doc.createElement('span'); i.className = 'h-w__i'; i.textContent = t; x.appendChild(i); inner.push(i); }
          made.push(x); frag.appendChild(x);
        });
        n.parentNode.replaceChild(frag, n);
        inner.undo = inner.undo || [];
        inner.undo.push(function () { if (!made[0].parentNode) return; made[0].parentNode.insertBefore(n, made[0]); made.forEach(function (m) { m.remove(); }); });
      });
    };
    walk(el);
    return inner;
  }
  function words(el, name) {
    var c = look(el); if (!el.animate || name === 'still' || name === 'none') return function () {};
    if (name === 'print' || touch()) {
      var hide = c.rtl ? 'inset(-20% -5% -30% 105%)' : 'inset(-20% 105% -30% -5%)';
      var a = el.animate([{ clipPath: hide }, { clipPath: 'inset(-20% -5% -30% -5%)' }], { duration: Math.min(1100, c.reveal * 0.8), easing: c.move, fill: 'both' }); a.pause();
      later(function () { a.cancel(); });
      return function () { a.play(); a.finished.then(function () { a.cancel(); }, function () {}); };
    }
    var list = wrapWords(el), anims = [], done = false;
    var undo = function () { if (done) return; done = true; anims.forEach(function (x) { x.cancel(); }); (list.undo || []).forEach(function (fn) { fn(); }); };
    list.forEach(function (w) { w.style.transform = 'translateY(125%)'; });
    later(undo);
    return function () {
      var tops = [];
      anims = list.map(function (w) {
        var top = Math.round(w.parentNode.offsetTop), line = tops.indexOf(top); if (line < 0) { tops.push(top); line = tops.length - 1; }
        return w.animate([{ transform: 'translateY(125%)' }, { transform: 'none' }], { duration: c.reveal * 0.85, delay: line * c.stagger, easing: c.enter, fill: 'both' });
      });
      Promise.all(anims.map(function (x) { return x.finished; })).then(undo, function () {});
    };
  }

  // Plays once, when a fifth of the element is on screen. Keyboard focus also plays it, so nothing waits hidden.
  // Measured by its box: an IntersectionObserver never fires for an element that starts fully clipped.
  var waiting = [];
  function whenSeen(el, play) {
    var w = { el: el, fire: function () { var i = waiting.indexOf(w); if (i < 0) return; waiting.splice(i, 1); el.setAttribute('data-revealed', ''); play(); } };
    waiting.push(w);
    later(function () { waiting = waiting.filter(function (x) { return x !== w; }); });
    on(el.closest('.h-screen, .h-scene, .h-act') || el, 'focusin', w.fire);
  }
  function drawWaiting() {
    if (!waiting.length) return;
    var H = innerHeight, W = html.clientWidth;
    waiting.slice().forEach(function (w) {
      var r = w.el.getBoundingClientRect(); if (!r.height) return;
      var seen = Math.min(H, r.bottom) - Math.max(0, r.top);
      if (seen >= Math.min(r.height, H) * 0.2 && r.right > 0 && r.left < W) w.fire();
    });
  }
  function bindReveal() {
    if (calm()) return;
    $$('[data-reveal]').forEach(function (el) {
      if (el.hasAttribute('data-revealed') || el.closest('.h-act, dialog')) return;
      var ask = el.getAttribute('data-reveal'), c = look(el);
      var text = el.matches('h1, h2, h3, .h-title, .h-display, .h-headline');
      if (text) whenSeen(el, words(el, ask || c.words));
      else if (el.querySelector('img, video, picture, canvas, svg, .h-screen__art') || ENTER[ask]) whenSeen(el, enter(el, ask || c.entrance));
    });
  }

  // ------------------------------------------------------------------ the map: where every screen is, and where the page may rest
  function top(el) { return el.getBoundingClientRect().top + scrollY; }
  function measure() {
    var H = innerHeight, list = [];
    $$('.h-sheets').forEach(function (g) {
      var y = top(g), kids = $$(':scope > .h-screen', g);
      kids.forEach(function (s) { list.push({ el: s, top: y, size: s.offsetHeight, sheet: true }); y += s.offsetHeight; });
      g.__sheets = kids;
    });
    $$('.h-screen, .h-scene, .h-act').forEach(function (s) { if (!s.parentElement.classList.contains('h-sheets')) list.push({ el: s, top: top(s), size: s.offsetHeight }); });
    list.sort(function (a, b) { return a.top - b.top; });
    state.targets = list;
    var max = html.scrollHeight - H, stops = [];
    // Each stop knows whether the space after it leads straight to the next one. Where it does not (a long screen, ordinary
    // content between screens) the page may rest anywhere.
    list.forEach(function (t, i) {
      var act = state.acts.filter(function (a) { return a.el === t.el; })[0];
      var steps = act ? act.stops : t.el.__steps ? t.el.__steps : [0], run = t.size - H;
      steps.forEach(function (f, k) { stops.push({ y: t.top + f * run, t: t, linked: k < steps.length - 1 }); });
      var next = list[i + 1], last = stops[stops.length - 1];
      if (t.size > H * 1.25 && steps.length === 1) { stops.push({ y: t.top + run, t: t, linked: false }); last = stops[stops.length - 1]; }
      last.linked = !!next && Math.abs(next.top - (t.top + t.size)) < 4;
    });
    state.stops = stops.map(function (s) { return { y: clamp(Math.round(s.y), 0, max), t: s.t, linked: s.linked }; });
    state.depths.forEach(function (d) { d.top = top(d.host); d.size = d.host.offsetHeight; });
  }

  // ------------------------------------------------------------------ scroll scenes
  // Every act has a stage as tall as the window that stays while the page scrolls past it. `draw(p)` places its parts for
  // p = 0..1; `stops` are the moments that are complete. Reduced motion only ever draws those moments.
  var ACTS = {
    // A small window opens until it is the whole screen.
    aperture: function (el, stage) {
      var win = stage.querySelector('.h-act__window'), pic = win.querySelector('img, video, picture, canvas');
      return {
        length: 1.3, stops: [0, 1],
        draw: function (p, W, H) {
          var wide = W > H, v = function (n, d) { return num(cssVar(el, n), d); };
          var fresh = !this.box;
          if (fresh) this.box = wide ? [v('--from-x', 0.54), v('--from-y', 0.17), v('--from-w', 0.36), v('--from-h', 0.66)] : [v('--from-x-tall', 0.1), v('--from-y-tall', 0.44), v('--from-w-tall', 0.8), v('--from-h-tall', 0.46)];
          if (fresh && doc.documentElement.dir === 'rtl') this.box[0] = 1 - this.box[0] - this.box[2]; // --from-x counts from the reading side
          var b = this.box, t = smooth(part(p, 0, 0.92));
          var sx = lerp(b[2], 1, t), sy = lerp(b[3], 1, t), x = lerp(b[0], 0, t) * W, y = lerp(b[1], 0, t) * H, z = lerp(Math.max(b[2], b[3]) * 1.02, 1, t);
          win.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
          pic.style.transform = 'translate3d(' + (W / 2 - z * W / (2 * sx)).toFixed(1) + 'px,' + (H / 2 - z * H / (2 * sy)).toFixed(1) + 'px,0) scale(' + (z / sx).toFixed(4) + ',' + (z / sy).toFixed(4) + ')';
        },
        resize: function () { this.box = null; }, clear: function () { win.style.transform = pic.style.transform = ''; },
      };
    },
    // Scrolling down travels sideways. It rests where whole panels fill the window.
    traverse: function (el, stage) {
      var track = stage.querySelector('.h-act__track'), max = 0, rtl = getComputedStyle(el).direction === 'rtl';
      return {
        stops: [0, 1],
        resize: function (W) {
          track.style.transform = 'none';
          max = Math.max(0, track.scrollWidth - W);
          this.px = max;
          var edges = [0]; $$(':scope > *', track).reduce(function (x, k) { x += k.offsetWidth; edges.push(x); return x; }, 0);
          var whole = edges.filter(function (e) { return e <= max + 2 && edges.some(function (o) { return Math.abs(o - e - W) < 3; }); });
          this.stops = max ? whole.map(function (e) { return clamp(e / max, 0, 1); }) : [0];
          if (max && this.stops[this.stops.length - 1] < 0.998) this.stops.push(1);
        },
        draw: function (p) { track.style.transform = 'translate3d(' + ((rtl ? 1 : -1) * p * max).toFixed(1) + 'px,0,0)'; },
        clear: function () { track.style.transform = ''; },
      };
    },
    // An object turns: [data-view] photographs taken around it, or one seen from above with data-spin="360".
    turntable: function (el, stage) {
      var views = $$('[data-view]', stage), spin = stage.querySelector('[data-spin]'), steps = $$('.h-scene__step', stage);
      var n = Math.max(2, steps.length || views.length), at = -1;
      return {
        length: (n - 1) * 0.85, stops: Array.from({ length: n }, function (_, i) { return i / (n - 1); }),
        draw: function (p) {
          var k = p * (views.length - 1);
          views.forEach(function (v, i) { var d = k - i, a = Math.abs(d); v.style.visibility = a < 0.5 ? 'visible' : 'hidden'; if (a < 0.5) v.style.transform = 'perspective(1600px) rotateY(' + (-d * 170).toFixed(2) + 'deg)'; });
          if (spin) spin.style.transform = 'rotate(' + (p * num(spin.getAttribute('data-spin'), 360)).toFixed(2) + 'deg)';
          var s = Math.round(p * (n - 1)); if (s !== at) { at = s; steps.forEach(function (x, i) { x.classList.toggle('is-active', i === s); }); }
        },
        clear: function () { views.concat(spin || []).forEach(function (v) { v.style.transform = v.style.visibility = ''; }); steps.forEach(function (s) { s.classList.remove('is-active'); }); },
      };
    },
    // An image grows in strips, each at its own speed. They already stand at uneven heights at the start, low on the side of the words.
    slats: function (el, stage) {
      var box = stage.querySelector('.h-act__slats'), src = box.querySelector('img'), n = touch() ? 5 : 9, strips = [];
      for (var i = 0; i < n; i++) {
        var s = make('span', 'h-act__slat', 'left:' + (i * 100) / n + '%;width:' + (100 / n + 0.12) + '%'), pic = src.cloneNode(false);
        pic.alt = ''; pic.loading = 'eager'; pic.style.cssText = 'left:' + -i * 100 / (1 + n * 0.0012) + '%;width:' + (n * 100) / (1 + n * 0.0012) + '%';
        s.appendChild(pic); box.appendChild(s); strips.push(s);
      }
      var late = [0.12, 0.3, 0.02, 0.22, 0.36, 0.08, 0.28, 0.16, 0.33], wide = innerWidth > innerHeight;
      var stand = wide ? [7, 15, 4, 11, 34, 58, 46, 77, 66] : [16, 31, 22, 40, 27]; // percent of the height
      if (wide && n === 5) stand = [6, 13, 9, 62, 44];
      if (doc.documentElement.dir === 'rtl') stand = stand.slice().reverse();
      return {
        length: 1.3, stops: [0, 1],
        draw: function (p) { strips.forEach(function (s, i) { s.style.transform = 'translate3d(0,' + ((1 - smooth(part(p, late[i % 9], late[i % 9] + 0.56))) * (100 - stand[i])).toFixed(2) + '%,0)'; }); },
        clear: function () { strips.forEach(function (s) { s.remove(); }); },
      };
    },
    // A film seen through a word. The word grows until you are inside it.
    through: function (el, stage) {
      var box = stage.querySelector('.h-act__type'), word = box.getAttribute('data-word') || '', NS = 'http://www.w3.org/2000/svg', id = 'h-thru-' + Math.random().toString(36).slice(2, 8);
      var svg = doc.createElementNS(NS, 'svg'), add = function (p, t, a) { var e = doc.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
      svg.setAttribute('aria-hidden', 'true');
      var mask = add(add(svg, 'defs', {}), 'mask', { id: id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' });
      add(mask, 'rect', { width: '100%', height: '100%', fill: '#fff' });
      var g = add(mask, 'g', {}), text = add(g, 'text', { 'text-anchor': 'middle', fill: '#000' }); text.textContent = word;
      add(svg, 'rect', { width: '100%', height: '100%', fill: 'var(--bg)', mask: 'url(#' + id + ')' });
      box.appendChild(svg);
      var cx = 0, cy = 0;
      return {
        length: 1.5, stops: [0, 1],
        resize: function (W, H) {
          svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); g.removeAttribute('transform');
          var cs = getComputedStyle(box); text.style.fontFamily = cs.fontFamily; text.style.fontWeight = cs.fontWeight; text.style.fontSize = '100px';
          text.setAttribute('x', 0); text.setAttribute('y', 0);
          var b = text.getBBox(), size = Math.min((W * 0.9 / b.width) * 100, H * 0.72);
          text.style.fontSize = size + 'px';
          var ctx = doc.createElement('canvas').getContext('2d'); ctx.font = cs.fontWeight + ' 100px ' + cs.fontFamily;
          var m = ctx.measureText(word), up = (m.actualBoundingBoxAscent / 100) * size, down = (m.actualBoundingBoxDescent / 100) * size;
          text.setAttribute('x', W / 2); text.setAttribute('y', H / 2 + (up - down) / 2);
          // Grow from the stem of a letter near the middle, so ink (not a gap) opens over the screen.
          var w0 = (ctx.measureText(word.slice(0, Math.floor(word.length / 2))).width / 100) * size, wAll = (m.width / 100) * size;
          cx = W / 2 - wAll / 2 + w0 + size * 0.09; cy = H / 2;
        },
        draw: function (p) {
          var t = part(p, 0.04, 0.9), s = Math.pow(touch() ? 14 : 34, t * t);
          g.setAttribute('transform', 'translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ') scale(' + s.toFixed(3) + ') translate(' + (-cx).toFixed(1) + ' ' + (-cy).toFixed(1) + ')');
          box.style.opacity = (1 - part(p, 0.74, 0.9)).toFixed(3); box.style.visibility = p > 0.905 ? 'hidden' : '';
        },
        clear: function () { svg.remove(); box.style.opacity = box.style.visibility = ''; },
      };
    },
  };
  function bindActs() {
    state.acts = [];
    $$('.h-act').forEach(function (el) {
      var stage = el.querySelector(':scope > .h-act__stage'), kind = ACTS[el.getAttribute('data-act')]; if (!stage || !kind) return;
      el.setAttribute('data-live', '');
      var a = kind(el, stage); a.el = el; a.p = -1;
      a.ends = $$(':scope > [data-at="end"]', stage);
      a.length = num(el.getAttribute('data-length'), a.length);
      state.acts.push(a);
      later(function () { if (a.clear) a.clear(); el.removeAttribute('data-live'); el.removeAttribute('data-done'); el.style.removeProperty('--act'); a.ends.forEach(function (e) { e.style.opacity = ''; e.inert = false; }); });
    });
  }
  function sizeActs() {
    var W = html.clientWidth, H = innerHeight;
    state.acts.forEach(function (a) {
      if (a.resize) a.resize(W, H);
      a.el.style.setProperty('--act', a.px != null ? a.px + 'px' : a.length * 100 + 'svh'); a.p = -1;
    });
  }
  function drawActs(y) {
    var W = html.clientWidth, H = innerHeight;
    state.acts.forEach(function (a) {
      var t = state.targets.filter(function (x) { return x.el === a.el; })[0]; if (!t) return;
      if (y + H < t.top - H * 0.5 || y > t.top + t.size + H * 0.5) { if (a.p >= 0 && a.p <= 1 && a.near === false) return; a.near = false; } else a.near = true;
      var p = clamp((y - t.top) / Math.max(1, t.size - H), 0, 1);
      if (calm()) p = a.stops.reduce(function (b, s) { return Math.abs(s - p) < Math.abs(b - p) ? s : b; }, a.stops[0]);
      if (Math.abs(p - a.p) < 0.0002) return;
      a.p = p; a.draw(p, W, H);
      var e = part(p, 0.82, 0.97);
      a.ends.forEach(function (x) { x.style.opacity = e.toFixed(3); x.inert = e < 0.5; });
      if (e >= 0.5) a.el.setAttribute('data-done', ''); else a.el.removeAttribute('data-done');
    });
    // Sheets: the screen underneath is pushed back a little by the one that covers it.
    if (calm()) return;
    state.targets.forEach(function (t, i) {
      if (!t.sheet) return; var next = state.targets[i + 1]; if (!next || !next.sheet || next.el.parentElement !== t.el.parentElement) return;
      var q = clamp((y - t.top) / t.size, 0, 1); if (q === t.q) return; t.q = q;
      t.el.style.transform = q > 0 && q < 1 ? 'translate3d(0,' + (-7 * q).toFixed(2) + '%,0) rotate(' + ((i % 2 ? 1 : -1) * 1.1 * q).toFixed(3) + 'deg)' : '';
    });
  }
  function bindDepth() {
    state.depths = calm() ? [] : $$('[data-depth]').map(function (el) { return { el: el, host: el.closest('.h-screen, .h-scene, .h-act') || el.parentElement, k: num(el.getAttribute('data-depth'), 0) * (touch() ? 0.4 : 1) }; });
    later(function () { state.depths.forEach(function (d) { d.el.style.translate = ''; }); state.depths = []; $$('.h-sheets > .h-screen').forEach(function (s) { s.style.transform = ''; }); });
  }
  function drawDepth(y) {
    var H = innerHeight;
    state.depths.forEach(function (d) { var q = (y + H - d.top) / (H + d.size); if (q < -0.05 || q > 1.05) return; d.el.style.translate = '0 ' + ((0.5 - q) * 16 * d.k).toFixed(2) + '%'; });
  }

  // ------------------------------------------------------------------ steps on one stage
  function bindScenes() {
    $$('.h-scene').forEach(function (scene) {
      var stage = scene.querySelector(':scope > .h-scene__stage'), steps = $$('.h-scene__step', scene); if (!stage || !steps.length) return;
      var media = $$('[data-step-media]', scene), n = steps.length;
      scene.setAttribute('data-live', ''); scene.style.setProperty('--act', (n - 1) * 100 + 'svh');
      scene.__steps = steps.map(function (_, i) { return n > 1 ? i / (n - 1) : 0; });
      scene.__set = function (i) {
        if (scene.__at === i) return; scene.__at = i;
        steps.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
        media.forEach(function (m) { m.classList.toggle('is-active', num(m.getAttribute('data-step-media'), 0) === i + 1); });
      };
      scene.__set(0);
      steps.forEach(function (s, i) { on(s, 'focusin', function () { if (scene.__at !== i) go(top(scene) + i * innerHeight, true); }); });
      later(function () { scene.removeAttribute('data-live'); scene.style.removeProperty('--act'); delete scene.__at; steps.concat(media).forEach(function (s) { s.classList.remove('is-active'); }); });
    });
  }

  // ------------------------------------------------------------------ glide and settle
  // The wheel glides (Lenis, mouse only; phones and reduced motion keep their own scrolling). When the page has been still for
  // a moment between two screens, it eases to a complete one. Any touch, wheel or key takes the page back at once.
  var tween = 0;
  function stopTween() { if (tween) { cancelAnimationFrame(tween); tween = 0; } }
  function go(y, now, ms) {
    stopTween();
    if (now || calm()) { if (state.lenis) state.lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo({ top: y, behavior: 'instant' }); return; }
    ms = ms || 1000;
    var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    if (state.lenis) { state.lenis.scrollTo(y, { duration: ms / 1000, easing: ease, force: true }); return; }
    var from = scrollY, t0 = performance.now();
    var step = function (t) { var k = clamp((t - t0) / ms, 0, 1); window.scrollTo({ top: lerp(from, y, ease(k)), behavior: 'instant' }); tween = k < 1 ? requestAnimationFrame(step) : 0; };
    tween = requestAnimationFrame(step);
  }
  function restFor(y, dir) {
    var s = state.stops, H = innerHeight, i = 0; if (!s.length) return null;
    while (i < s.length - 1 && s[i + 1].y <= y + 1) i++;
    var a = s[i], b = s[i + 1]; if (!b || !a.linked || y < a.y || Math.abs(y - a.y) < 2 || Math.abs(b.y - y) < 2) return null;
    var ahead = H * num(cssVar(html, '--settle-ahead'), 0.1);
    return dir >= 0 ? (y - a.y > ahead ? b.y : a.y) : (b.y - y > ahead ? a.y : b.y);
  }
  function bindScroll() {
    var glide = html.hasAttribute('data-screens') && html.getAttribute('data-screens') !== 'free';
    var Lenis = state.opts.Lenis || window.Lenis;
    state.lenis = null;
    if (glide && state.tier === 'full' && Lenis) {
      var lenis = state.lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 }), raf = 0;
      var loop = function (t) { lenis.raf(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
      later(function () { cancelAnimationFrame(raf); lenis.destroy(); state.lenis = null; });
    }
    var idle = num(cssVar(html, '--settle-idle'), 140) * (touch() ? 1.4 : 1), lo = num(cssVar(html, '--settle-min'), 520), hi = num(cssVar(html, '--settle-max'), 1000);
    var timer = 0, held = false, last = scrollY, dir = 1, frame = 0;
    var settle = function () {
      if (!glide || calm() || held || tween || doc.querySelector('dialog[open]')) return;
      if (window.visualViewport && visualViewport.scale > 1.02) return;
      var y = scrollY, to = restFor(y, dir); if (to === null) return;
      go(to, false, clamp(lo + (hi - lo) * Math.abs(to - y) / innerHeight, lo, hi * 1.3));
    };
    var arm = function () { clearTimeout(timer); timer = setTimeout(settle, idle); };
    var draw = function () { frame = 0; var y = scrollY; drawActs(y); drawDepth(y); follow(y); drawWaiting(); };
    state.draw = draw;
    on(window, 'scroll', function () { var y = scrollY; if (Math.abs(y - last) > 0.5) dir = y > last ? 1 : -1; last = y; if (!frame) frame = requestAnimationFrame(draw); arm(); }, { passive: true });
    on(window, 'wheel', stopTween, { passive: true });
    on(window, 'keydown', stopTween);
    on(window, 'touchstart', function () { held = true; stopTween(); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (t) { on(window, t, function (e) { held = e.touches.length > 0; arm(); }, { passive: true }); });
    // A mouse held down is dragging the scrollbar or selecting text.
    on(window, 'pointerdown', function (e) { if (e.pointerType === 'mouse') held = true; }, true);
    on(window, 'pointerup', function (e) { if (e.pointerType === 'mouse') { held = false; arm(); } }, true);
    on(window, 'blur', function () { held = false; });
    on(doc, 'click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      var id = decodeURIComponent(a.getAttribute('href').slice(1)), el = id && id !== 'top' ? doc.getElementById(id) : id === 'top' ? doc.getElementById('top') || html : null; if (!el) return;
      e.preventDefault(); history.pushState(null, '', '#' + id); scrollToEl(el);
      var had = el.hasAttribute('tabindex'); if (!had) el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); if (!had) el.addEventListener('blur', function () { el.removeAttribute('tabindex'); }, { once: true });
    });
    later(function () { clearTimeout(timer); cancelAnimationFrame(frame); stopTween(); state.draw = null; });
  }
  function scrollToEl(el) {
    var t = state.targets.filter(function (x) { return x.el === el; })[0], y = el === html ? 0 : t ? t.top : top(el);
    go(clamp(y, 0, html.scrollHeight - innerHeight), false, clamp(700 + Math.abs(y - scrollY) * 0.12, 700, 1600));
  }

  // ------------------------------------------------------------------ the full-screen menu
  function bindMenu() {
    $$('[data-menu-open]').forEach(function (b) {
      var d = doc.getElementById(b.getAttribute('data-menu-open'));
      if (!d || !d.showModal) return;
      on(b, 'click', function () { d.showModal(); if (state.lenis) state.lenis.stop(); });
      on(d, 'close', function () { if (state.lenis) state.lenis.start(); b.focus({ preventScroll: true }); });
      $$('[data-menu-close], a[href^="#"]', d).forEach(function (x) { on(x, 'click', function () { d.close(); }); });
    });
  }

  // ------------------------------------------------------------------ film controls
  function bindVideo() {
    if (calm()) $$('video[autoplay]').forEach(function (v) { v.pause(); });
    $$('[data-video-controls]').forEach(function (box) {
      var host = box.closest('.h-screen__media, .h-screen__bg, .h-frame, .h-tile__media') || box.parentElement;
      var v = host.querySelector('video'); if (!v) return;
      var play = box.querySelector('[data-video="play"]'), sound = box.querySelector('[data-video="sound"]');
      var name = function (b, k, d) { return b.getAttribute('data-' + k) || d; };
      var sync = function () {
        if (play) { play.setAttribute('aria-pressed', String(v.paused)); play.setAttribute('aria-label', v.paused ? name(play, 'label-play', 'Play the film') : name(play, 'label-pause', 'Pause the film')); }
        if (sound) { sound.setAttribute('aria-pressed', String(!v.muted)); sound.setAttribute('aria-label', v.muted ? name(sound, 'label-on', 'Turn the sound on') : name(sound, 'label-off', 'Mute the film')); }
      };
      if (play) on(play, 'click', function () { if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); });
      if (sound) on(sound, 'click', function () { v.muted = !v.muted; });
      on(v, 'play', sync); on(v, 'pause', sync); on(v, 'volumechange', sync);
      sync();
    });
  }

  // ------------------------------------------------------------------ fit engine: every screen holds its content
  // Shrinks a screen's type in small steps (--fit), then drops [data-optional] lines, and only then lets the screen
  // grow (data-fit="flow") with a console warning that names it. Never clips.
  function framesOf(s) { return $$(':scope > .h-screen__frame, :scope > .h-scene__stage > .h-screen__frame, :scope > .h-act__stage > .h-screen__frame, :scope > .h-act__stage > .h-act__track > * > .h-screen__frame', s); }
  function fitOne(s) {
    var frames = framesOf(s); if (!frames.length) return null;
    s.removeAttribute('data-fit'); s.style.removeProperty('--fit');
    var over = function () { return frames.some(function (f) { return f.scrollHeight > f.clientHeight + 1; }); };
    var name = s.id ? '#' + s.id : (s.getAttribute('aria-label') || (s.querySelector('h1, h2, h3') || {}).textContent || s.className).toString().trim().slice(0, 48);
    if (!over()) return { name: name, fit: 1 };
    for (var i = 0; i < FIT_STEPS.length; i++) { s.style.setProperty('--fit', String(FIT_STEPS[i])); if (!over()) return { name: name, fit: FIT_STEPS[i] }; }
    s.setAttribute('data-fit', 'compact');
    if (!over()) return { name: name, fit: 'compact' };
    s.setAttribute('data-fit', 'flow');
    console.warn('[Halation] Screen "' + name + '" does not fit a ' + innerWidth + 'x' + innerHeight + ' viewport, even with smaller type and its optional lines hidden. Split it into two screens or cut copy.');
    return { name: name, fit: 'flow' };
  }
  function fit() {
    if (!doc) return [];
    state.fit = $$('.h-screen, .h-scene, .h-act').map(fitOne).filter(Boolean);
    sizeActs(); measure(); if (state.draw) state.draw();
    return state.fit;
  }
  function bindFit() {
    var t = 0, w = innerWidth, h = innerHeight;
    on(window, 'resize', function () {
      // A phone toolbar sliding changes only the height a little; screens are sized to the small viewport, so ignore it.
      if (Math.abs(innerWidth - w) < 1 && Math.abs(innerHeight - h) < 120) return;
      clearTimeout(t); t = setTimeout(function () { w = innerWidth; h = innerHeight; fit(); }, 140);
    });
    // The page grew or shrank without a resize (late images, an opened section): only the map changes.
    if (window.ResizeObserver) { var last = 0, ro = new ResizeObserver(function () { var s = html.scrollHeight; if (Math.abs(s - last) > 2) { last = s; measure(); if (state.draw) state.draw(); } }); ro.observe(doc.body); later(function () { ro.disconnect(); }); }
    later(function () { clearTimeout(t); });
  }

  // ------------------------------------------------------------------ nav and pager follow the page
  var COPY = ['data-theme', 'data-field', 'data-palette', 'data-philosophy', 'data-project'];
  var navs = [], pagers = [], dots = [];
  function mirror(list, src) {
    var over = src.getAttribute('data-layout') || (src.classList.contains('h-act') && src.hasAttribute('data-done') && src.getAttribute('data-act') !== 'traverse' && src.getAttribute('data-act') !== 'turntable' ? 'cover' : '');
    var theme = over === 'cover' && src.classList.contains('h-act') ? ((src.querySelector('[data-at="end"]') || src).getAttribute('data-theme') || 'dark') : null;
    list.forEach(function (n) {
      COPY.forEach(function (a) { var v = a === 'data-theme' && theme ? theme : src.getAttribute(a); if (v !== null) { if (n.getAttribute(a) !== v) n.setAttribute(a, v); } else if (n.hasAttribute(a)) n.removeAttribute(a); });
      if (over) { if (n.getAttribute('data-over') !== over) n.setAttribute('data-over', over); } else n.removeAttribute('data-over');
    });
  }
  function at(y) { var t = state.targets, k = -1; for (var i = 0; i < t.length && t[i].top <= y; i++) k = i; return k; }
  function follow(y) {
    navs.forEach(function (n) { n.classList.toggle('is-scrolled', y > 24); });
    var H = innerHeight, mid = Math.max(0, at(y + H / 2)), under = Math.max(0, at(y + 28)), t = state.targets;
    if (!t.length) return;
    mirror(navs, t[under].el); mirror(pagers, t[mid].el);
    if (t[mid].el.__set) t[mid].el.__set(clamp(Math.round((y - t[mid].top) / H), 0, t[mid].el.__steps.length - 1));
    if (mid !== state.current) { state.current = mid; dots.forEach(function (b, i) { if (i === mid) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  }
  function bindNav() {
    navs = $$('[data-nav]'); pagers = $$('[data-pager]'); dots = []; state.current = -1;
    pagers.forEach(function (p) {
      p.innerHTML = '';
      if (!p.getAttribute('aria-label')) p.setAttribute('aria-label', 'Screens');
      state.targets.forEach(function (t, i) {
        var b = doc.createElement('button'), h = t.el.querySelector('h1, h2, h3'); b.type = 'button';
        b.setAttribute('aria-label', t.el.getAttribute('aria-label') || (h && h.textContent.trim()) || 'Screen ' + (i + 1));
        b.addEventListener('click', function () { scrollToEl(t.el); });
        p.appendChild(b); dots.push(b);
      });
    });
    later(function () { pagers.forEach(function (p) { p.innerHTML = ''; }); navs.concat(pagers).forEach(function (n) { COPY.concat('data-over').forEach(function (a) { n.removeAttribute(a); }); }); });
  }

  // ------------------------------------------------------------------ galleries
  // Mouse drag. The cards follow the mouse, then glide to the nearest card at the mouse's speed: turning snap back on
  // at once would make the browser jump there in one frame. Returns a function that stops a glide. Touch scrolls natively.
  var GLIDE_STIFFNESS = 0.012, GLIDE_THROW = 200, GLIDE_WINDOW = 80;
  function bindGalleryDrag(track, rtl) {
    var d = null, moved = false, halted = false, raf = 0;
    var freeSnap = function () { track.style.removeProperty('scroll-snap-type'); };
    var glide = function (speed) {
      var cards = [].slice.call(track.children);
      if (!cards.length || calm()) return freeSnap();
      var edge = function (c) { return rtl ? c.offsetLeft + c.offsetWidth : c.offsetLeft; };
      var max = track.scrollWidth - track.clientWidth, from = track.scrollLeft, aim = from + speed * GLIDE_THROW;
      var target = cards.map(function (c) {
        return Math.min(rtl ? 0 : max, Math.max(rtl ? -max : 0, edge(c) - edge(cards[0])));
      }).reduce(function (best, p) { return Math.abs(p - aim) < Math.abs(best - aim) ? p : best; });
      var gap = from - target;
      // capped so the glide can't overshoot and hit the end of the list
      var limit = GLIDE_STIFFNESS * Math.abs(gap), v = Math.max(-limit, Math.min(limit, speed)), start = performance.now();
      var frame = function (now) {
        var t = now - start, off = (gap + (v + GLIDE_STIFFNESS * gap) * t) * Math.exp(-GLIDE_STIFFNESS * t);
        if (Math.abs(off) < 0.5) { track.scrollLeft = target; freeSnap(); return; }
        track.scrollLeft = target + off;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    on(track, 'pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(raf);
      halted = track.style.scrollSnapType === 'none'; // a press that stops a glide doesn't open the card under it
      moved = false;
      d = { x: e.clientX, scroll: track.scrollLeft, samples: [] };
    });
    on(track, 'pointermove', function (e) {
      if (!d) return;
      if (!moved) {
        if (Math.abs(e.clientX - d.x) <= 3) return;
        moved = true;
        d.x = e.clientX;
        track.style.scrollSnapType = 'none';
        // only now: capturing on press would send the click to the track instead of the card's link
        track.setPointerCapture(e.pointerId);
        track.classList.add('is-dragging');
      }
      track.scrollLeft = d.scroll - (e.clientX - d.x);
      var now = performance.now();
      d.samples.push([now, track.scrollLeft]);
      while (d.samples.length > 2 && now - d.samples[0][0] > GLIDE_WINDOW) d.samples.shift();
    });
    var end = function (e) {
      if (!d) return;
      var s = d.samples, first = s[0], last = s[s.length - 1];
      d = null;
      if (track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
      track.classList.remove('is-dragging');
      var fresh = last && performance.now() - last[0] < GLIDE_WINDOW && last[0] > first[0];
      if (track.style.scrollSnapType === 'none') glide(fresh ? (last[1] - first[1]) / (last[0] - first[0]) : 0);
      setTimeout(function () { moved = false; halted = false; }); // no click follows a release outside the track
    };
    on(track, 'pointerup', end);
    on(track, 'pointercancel', end);
    on(track, 'dragstart', function (e) { e.preventDefault(); }); // links and images start the browser's own drag
    on(track, 'click', function (e) {
      if (moved || halted) { e.preventDefault(); e.stopPropagation(); moved = false; halted = false; }
    }, true);
    later(function () { cancelAnimationFrame(raf); });
    return function () { cancelAnimationFrame(raf); freeSnap(); };
  }
  function bindGalleries() {
    $$('.h-gallery').forEach(function (g) {
      var track = g.querySelector('.h-gallery__track'); if (!track) return;
      var prev = g.querySelector('[data-gallery="prev"]'), next = g.querySelector('[data-gallery="next"]');
      var rtl = getComputedStyle(track).direction === 'rtl';
      var stopGlide = bindGalleryDrag(track, rtl);
      var stepBy = function (dir) {
        stopGlide();
        var item = track.firstElementChild, gap = num(getComputedStyle(track).columnGap, 16);
        var w = item ? item.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
        track.scrollBy({ left: dir * w * (rtl ? -1 : 1), behavior: calm() ? 'auto' : 'smooth' });
      };
      var update = function () {
        var max = track.scrollWidth - track.clientWidth, x = Math.abs(track.scrollLeft);
        if (prev) prev.disabled = x <= 2;
        if (next) next.disabled = x >= max - 2;
        var nav = g.querySelector('.h-gallery__nav'); if (nav) nav.hidden = max <= 2;
      };
      if (prev) on(prev, 'click', function () { stepBy(-1); });
      if (next) on(next, 'click', function () { stepBy(1); });
      on(track, 'scroll', update, { passive: true });
      on(window, 'resize', update);
      update();
    });
  }

  // ------------------------------------------------------------------ paper grain (Riso) and the pause button
  function bindGrain() {
    var g = doc.querySelector('.h-grain'), amount = num(cssVar(html, '--t-grain'), 0);
    if (state.opts.grain === false || amount <= 0) { if (g) g.remove(); return; }
    if (!html.style.getPropertyValue('--grain-img')) {
      var size = 180, cv = doc.createElement('canvas'); cv.width = cv.height = size;
      var ctx = cv.getContext('2d'); if (!ctx) return;
      var img = ctx.createImageData(size, size), d = img.data;
      for (var i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.random() < 0.5 ? 0 : 255; d[i + 3] = Math.random() * 120; }
      ctx.putImageData(img, 0, 0);
      html.style.setProperty('--grain-img', 'url(' + cv.toDataURL('image/png') + ')');
    }
    if (!g) doc.body.appendChild(make('div', 'h-grain'));
  }
  function setPaused(paused) {
    if (paused) html.setAttribute('data-ambient', 'paused'); else html.removeAttribute('data-ambient');
    $$('[data-motion-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(paused)); b.setAttribute('aria-label', paused ? b.getAttribute('data-label-play') || 'Play background motion' : b.getAttribute('data-label-pause') || 'Pause background motion'); });
    $$('video[data-ambient-video]').forEach(function (v) { if (paused) v.pause(); else v.play().catch(function () {}); });
  }
  function bindMotionToggle() {
    $$('[data-motion-toggle]').forEach(function (b) {
      var paused = html.getAttribute('data-ambient') === 'paused';
      b.setAttribute('aria-pressed', String(paused));
      if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', paused ? 'Play background motion' : 'Pause background motion');
      on(b, 'click', function () { setPaused(html.getAttribute('data-ambient') !== 'paused'); });
    });
  }

  // ------------------------------------------------------------------ film cuts between pages and views
  var shutter = null;
  function ensureShutter() {
    if (shutter && shutter.isConnected) return shutter;
    shutter = make('div', 'h-shutter'); shutter.innerHTML = '<span class="h-shutter__edge"></span>';
    doc.body.appendChild(shutter);
    return shutter;
  }
  function cutFrames(type, c) {
    var dir = c.rtl ? -1 : 1;
    var circle = function (r) { return 'circle(' + r + '% at 50% 50%)'; };
    if (type === 'wipe') return {
      out: [{ transform: 'translateX(' + -101 * dir + '%)', opacity: 1 }, { transform: 'translateX(0)', opacity: 1 }],
      inn: [{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(' + 101 * dir + '%)', opacity: 1 }],
      outE: cssEase('cut'), inE: cssEase('cut'), split: 0.5,
    };
    if (type === 'rise') return {
      out: [{ transform: 'translateY(101%)', opacity: 1 }, { transform: 'translateY(0)', opacity: 1 }],
      inn: [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-101%)', opacity: 1 }],
      outE: cssEase('develop'), inE: cssEase('dolly'), split: 0.45,
    };
    if (type === 'iris') return {
      out: [{ clipPath: circle(0), opacity: 1 }, { clipPath: circle(75), opacity: 1 }],
      inn: [{ clipPath: circle(75), opacity: 1 }, { clipPath: circle(0), opacity: 1 }],
      outE: cssEase('cut'), inE: cssEase('cut'), split: 0.5,
    };
    return { out: [{ opacity: 0 }, { opacity: 1 }], inn: [{ opacity: 1 }, { opacity: 0 }], outE: cssEase('drift'), inE: cssEase('develop'), split: type === 'fade-black' ? 0.45 : 0.5 };
  }
  function cutPlan(opts) {
    var c = look((opts && opts.scope) || html), still = calm();
    var type = still ? 'fade' : (opts && opts.type) || c.cut;
    return { c: c, type: type, ms: still ? 400 : c.transition, f: cutFrames(type, c), hold: still ? 0 : c.hold };
  }
  function cutOut(plan) {
    var sh = ensureShutter(); sh.setAttribute('data-cut', plan.type); sh.classList.add('is-active');
    sh.getAnimations().forEach(function (a) { a.cancel(); });
    return sh.animate(plan.f.out, { duration: plan.ms * plan.f.split, easing: plan.f.outE, fill: 'forwards' }).finished;
  }
  function cutIn(plan) {
    var sh = ensureShutter(); sh.setAttribute('data-cut', plan.type); sh.classList.add('is-active');
    var a = sh.animate(plan.f.inn, { duration: plan.ms * (1 - plan.f.split), easing: plan.f.inE, fill: 'forwards' });
    return a.finished.then(function () { sh.classList.remove('is-active'); sh.getAnimations().forEach(function (x) { x.cancel(); }); });
  }
  /** A cut inside a page or SPA: cover, run `swap` (may return a Promise), uncover. */
  function cut(swap, opts) {
    var plan = cutPlan(opts);
    return cutOut(plan)
      .then(function () { return swap ? swap() : null; })
      .then(function () { return plan.hold ? wait(plan.hold) : null; })
      .then(function () { return cutIn(plan); });
  }
  function bindCutLinks() {
    // Browsers with cross-document View Transitions get the CSS cut from the philosophy file; others get this one.
    if ('CSSViewTransitionRule' in window) return;
    $$('a[data-cut]').forEach(function (a) {
      on(a, 'click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
        e.preventDefault();
        var plan = cutPlan({ type: a.getAttribute('data-cut') || undefined });
        session.set('h-cut-in', plan.type);
        cutOut(plan).then(function () { location.href = a.href; });
      });
    });
  }
  function resumeIncomingCut() {
    var type = session.get('h-cut-in'); if (!type) return;
    session.del('h-cut-in');
    var plan = cutPlan({ type: type });
    var sh = ensureShutter(); sh.setAttribute('data-cut', plan.type); sh.classList.add('is-active');
    sh.animate([plan.f.out[1], plan.f.out[1]], { duration: 1, fill: 'forwards' });
    requestAnimationFrame(function () { cutIn(plan); });
  }

  // ------------------------------------------------------------------ debug overlay (?h-debug)
  function debug() {
    var box = make('div', '', 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.8);color:#fff;pointer-events:none;white-space:pre;max-width:60vw');
    doc.body.appendChild(box);
    var frames = 0, t0 = performance.now();
    (function loop(t) {
      frames++;
      if (t - t0 >= 1000) {
        var fits = state.fit.map(function (f) { return f.fit === 1 ? '' : f.name + ':' + f.fit; }).filter(Boolean);
        box.textContent = 'fps ' + Math.round((frames * 1000) / (t - t0)) + '  tier ' + state.tier + '  ' + innerWidth + 'x' + innerHeight +
          '\n' + (html.getAttribute('data-philosophy') || 'no philosophy') + ' / ' + (html.getAttribute('data-palette') || 'default') +
          (html.scrollWidth > innerWidth + 1 ? '\nOVERFLOW-X: page is ' + html.scrollWidth + 'px wide' : '') +
          (fits.length ? '\nfit: ' + fits.join('  ') : '\nfit: every screen at 1');
        frames = 0; t0 = t;
      }
      requestAnimationFrame(loop);
    })(t0);
  }

  // ------------------------------------------------------------------ lifecycle
  function bindAll() {
    registerProps();
    bindScenes();
    bindActs();
    bindDepth();
    bindGalleries();
    fit();
    bindFit();
    bindNav();
    bindScroll();
    bindReveal();
    state.draw();
    bindGrain();
    bindMotionToggle();
    bindMenu();
    bindVideo();
    bindCutLinks();
  }
  function unbindAll() { var c = state.cleanups; state.cleanups = []; c.reverse().forEach(function (fn) { try { fn(); } catch (e) { /* already gone */ } }); }
  function rebind() { unbindAll(); bindAll(); }
  function setTier(t) { state.forced = t || null; applyTier(); rebind(); return state.tier; }

  function init(opts) {
    if (!doc) return api;
    if (state.started) { rebind(); return api; }
    state.started = true;
    state.opts = opts || {};
    applyTier();
    if (!state.watching) {
      state.watching = true;
      ['(prefers-reduced-motion: reduce)', '(hover: none), (pointer: coarse)', '(max-width: 767px)'].forEach(function (q) {
        var m = mq(q);
        if (m.addEventListener) m.addEventListener('change', function () { if (state.forced || !state.started) return; var before = state.tier; applyTier(); if (before !== state.tier) rebind(); });
      });
    }
    bindAll();
    resumeIncomingCut();
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { if (state.started) fit(); });
    if (state.opts.debug || /[?&]h-debug\b/.test(location.search)) debug();
    return api;
  }

  var api = {
    version: VERSION,
    init: init,
    rebind: rebind,
    refresh: fit,
    fit: fit,
    scrollTo: scrollToEl,
    setTier: setTier,
    get tier() { return state.tier; },
    /** Every position where the page rests on a complete screen. Tests and screenshots use it. */
    get stops() { return state.stops.map(function (s) { return s.y; }); },
    /** True when the page is somewhere it may stay: a complete screen, or content that scrolls freely. */
    get rested() { return !tween && restFor(scrollY, 1) === null; },
    look: look,
    cut: cut,
    pause: function () { setPaused(true); },
    resume: function () { setPaused(false); },
    destroy: function () { unbindAll(); state.started = false; },
  };
  return api;
});
