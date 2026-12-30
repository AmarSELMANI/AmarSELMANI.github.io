// Renders the portfolio from src/content.mjs:
//   node src/build.mjs  ->  index.html, services.html, work/<slug>/index.html (one description page per
//                           project), and the same under fr/ and it/; then 404.html, sitemap.xml and robots.txt
// Design: "Clean Sheet", the simpler edition of "Contact Sheet" (kept at archive/contact-sheet/ and the
// git tag design-contact-sheet). Halation 1.0.0 motion and colours (Thriller · intensity 1 · light first,
// tint "selmani"), set in Zalando Sans, with the headline font chosen in assets/site.css.
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, projects, shots, T } from './content.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The demo pages load the same fonts: keep their <link> in step when this changes.
const FONTS = 'https://fonts.googleapis.com/css2?family=Ysabeau:wght@1..1000&family=Zalando+Sans:wght@200..900&family=Fragment+Mono&display=swap';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const g = (name, cls = '') => `<svg class="h-glyph${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#g-${name}"></use></svg>`;
// {c:x} circled · {u:x} underlined · {k:x} key red · {em:x} the end of a headline · {code:x} code
const rich = (s) => esc(s)
  .replace(/\{c:([^}]+)\}/g, '<span class="mark" data-mark="circle">$1</span>')
  .replace(/\{u:([^}]+)\}/g, '<span class="mark mark--u" data-mark="underline">$1</span>')
  .replace(/\{k:([^}]+)\}/g, '<span class="kw">$1</span>')
  .replace(/\{em:([^}]+)\}/g, '<em>$1</em>')
  .replace(/\{code:([^}]+)\}/g, '<code>$1</code>');
const label = (text, extra = '') => `<p class="label h-eyebrow"${extra}>${text}</p>`;

// Where a page sits. `root` reaches the site root (assets, images, demos), `home` reaches the page's language
// home ('' at the top of a language) and `path` is the page under that home, for its URL. Home and services
// are at the top (depth 0); description pages are two folders down (work/<slug>/).
const loc = (t, path = '', depth = 0) => ({ root: '../'.repeat(depth) + (t.lang === 'en' ? '' : '../'), home: '../'.repeat(depth), path });
// The site's languages: the folder each one lives in, and how the switcher names it.
const LANGS = {
  en: { dir: '', label: 'EN', name: 'English' },
  fr: { dir: 'fr/', label: 'FR', name: 'Français' },
  it: { dir: 'it/', label: 'IT', name: 'Italiano' },
};
const homeHref = (L) => L.home || './';
const urlOf = (lang, path) => site.url + LANGS[lang].dir + path;
const alternates = (urls) => [...Object.entries(urls), ['x-default', urls.en]];
// the same page in each of the other languages
const langLinks = (t, L, cls, text, extra = '') => Object.entries(LANGS).filter(([lang]) => lang !== t.lang)
  .map(([lang, l]) => `<a class="${cls}" href="${L.root}${l.dir}${L.path ?? ''}" hreflang="${lang}" lang="${lang}"${extra}${text === 'label' ? ` aria-label="${l.name}"` : ''}>${l[text]}</a>`).join('');
// a project's page: its description page under the language home, or the B2B demo's own page
const projectHref = (L, pr) => (pr.page.startsWith('work/') ? L.home + pr.page : L.root + pr.page);
const byId = Object.fromEntries(projects.map((pr) => [pr.id, pr]));

// ------------------------------------------------------------------------ device mockups (real captures)
function mock(m, p, { alt = '', eager = false } = {}) {
  const img = (s, a = '') => `<img src="${p}${s.src}" alt="${esc(a)}" width="${s.w}" height="${s.h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${s.pos ? ` style="object-position:${s.pos}"` : ''}>`;
  // each phone frame takes the shape of its own screenshot, so a phone layout is never cropped
  const phone = (s, cls = '') => `<div class="mock mock--phone${cls}" style="--ar:${s.w} / ${s.h}"><div class="mock__screen">${img(s)}</div></div>`;
  if (m.kind === 'phones') {
    return `<div class="mock-pair" role="img" aria-label="${esc(alt)}">${m.phones.map((ph) => phone(ph)).join('')}</div>`;
  }
  return `<div class="mock mock--browser" role="img" aria-label="${esc(alt)}">
          <div class="mock__bar" aria-hidden="true"><i></i><i></i><i></i><span class="mock__url">${esc(m.url || '')}</span></div>
          <div class="mock__screen">${img({ src: m.src, w: m.w, h: m.h, pos: m.pos })}</div>
          ${m.phone ? phone(m.phone, ' mock--over') : ''}${m.phones ? `<div class="mock__phones">${m.phones.map((ph) => phone(ph)).join('')}</div>` : ''}
        </div>`;
}

// ------------------------------------------------------------------------ shared chrome
function head(t, L, c) {
  const p = L.root;
  // a page with no address of its own (404) is kept out of search results and has no canonical link
  const address = L.path == null ? '<meta name="robots" content="noindex">' : null;
  return `<!doctype html>
<!-- Clean Sheet · Halation 1.0.0 (Thriller · intensity 1 · light first, tint "selmani"). Generated by src/build.mjs: edit src/content.mjs. -->
<html lang="${t.lang}" data-genre="thriller" data-intensity="1" data-theme="light" data-tint="selmani">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(c.title)}</title>
<meta name="description" content="${esc(c.description)}">
<meta name="author" content="${site.name}">
${address ?? `<link rel="canonical" href="${urlOf(t.lang, L.path)}">
${alternates(Object.fromEntries(Object.keys(LANGS).map((l) => [l, urlOf(l, L.path)]))).map(([l, href]) => `<link rel="alternate" hreflang="${l}" href="${href}">`).join('\n')}`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.description)}">
<meta property="og:url" content="${urlOf(t.lang, L.path ?? '')}">
<meta property="og:image" content="${site.url}img/og${t.lang === 'en' ? '' : `-${t.lang}`}.jpg?v=${V}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${site.name} · ${t.home.hero.kicker}`)}">
<meta property="og:locale" content="${t.locale}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${p}favicon.svg" type="image/svg+xml">
<script>try{if(localStorage.getItem('pf-theme')==='dark'){var h=document.documentElement;h.dataset.theme='dark';h.removeAttribute('data-tint')}}catch(e){}</script>
<script>/* page changes: the new page is shown once it is ready (#pf-ready, after the scripts), so the cut never runs over its set-up; on a slow machine it stops waiting after a moment. A language switch (assets/site.js leaves a note) is a soft fade that keeps the reader's place */(function(){try{var h=document.documentElement,n=JSON.parse(sessionStorage.getItem('pf-swap')||'null');sessionStorage.removeItem('pf-swap');if(n&&n.to===location.pathname&&Date.now()-n.at<8000){window.pfSwap=n;h.classList.add('pf-swap')}if(document.referrer&&new URL(document.referrer).origin===location.origin){var l=document.createElement('link');l.rel='expect';l.href='#pf-ready';l.setAttribute('blocking','render');document.head.appendChild(l);setTimeout(function(){l.remove()},window.pfSwap?1500:900)}}catch(e){}})()</script>
<script>/* page cut safety net: when Chrome skips the cross-document transition (a slow first render), the page still opens out of black */try{if('CSSViewTransitionRule' in window&&document.referrer&&new URL(document.referrer).origin===location.origin)addEventListener('pagereveal',function(e){var n=performance.getEntriesByType('navigation')[0];if(!e.viewTransition&&(!n||n.type==='navigate'))document.documentElement.classList.add('pf-cut-in')},{once:true})}catch(e){}</script>
<script>/* price list: the visitor's choice, else dinars for visitors in Algeria, else euros */(function(){var c='eur';try{c=localStorage.getItem('pf-cur')||((Intl.DateTimeFormat().resolvedOptions().timeZone||'')==='Africa/Algiers'?'dzd':'eur')}catch(e){}document.documentElement.dataset.cur=c})()</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="${p}assets/halation/halation.css">
<link rel="stylesheet" href="${p}assets/halation/selmani.css">
<link rel="stylesheet" href="${p}assets/site.css">
</head>`;
}

function nav(t, L, page) {
  const home = page === 'home';
  const a = (hash) => (home ? `#${hash}` : `${homeHref(L)}#${hash}`);
  const cut = home ? '' : ' data-cut';
  const links = `
      <a href="${a('work')}"${cut}${page === 'work' ? ' aria-current="page"' : ''}>${t.nav.work}</a>
      <a href="${L.home}services.html"${page === 'services' ? ' aria-current="page"' : ' data-cut'}>${t.nav.services}</a>
      <a href="${a('about')}"${cut}>${t.nav.about}</a>
      <a href="#contact">${t.nav.contact}</a>`;
  return `
<a class="skip" href="#main">${t.skip}</a>
<header class="nav h-nav" data-nav>
  <a class="brand" href="${homeHref(L)}"${cut} aria-label="${t.nav.home}"><span class="brand__first">Mohamed Amar</span><span class="brand__last">Selmani</span></a>
  <nav class="nav__links" aria-label="${t.nav.main}">${links}
  </nav>
  <div class="nav__tools">
    <span class="nav__langs">${langLinks(t, L, 'nav__lang', 'label', ' data-cut')}</span>
    <button class="icon-btn" type="button" data-theme-toggle data-to-dark="${t.theme.toDark}" data-to-light="${t.theme.toLight}" aria-label="${t.theme.toDark}">${g('moon')}</button>
    <button class="icon-btn nav__menu" type="button" data-menu-open aria-haspopup="dialog" aria-controls="menu" aria-label="${t.nav.menu}">${g('menu')}</button>
  </div>
</header>
<dialog class="h-dialog menu" id="menu" data-sheet aria-label="${t.nav.main}">
  <nav class="menu__links">${links}
  </nav>
  <div class="menu__foot">
    <span class="menu__langs">${langLinks(t, L, 'btn-ink btn-ink--sm', 'name')}</span>
    <button class="h-btn h-btn--quiet h-btn--sm" type="button" data-menu-close>${g('close')}${t.nav.close}</button>
  </div>
</dialog>`;
}

function contact(t) {
  const c = t.contact, f = c.form;
  return `
  <section class="contact" id="contact" data-ambient="light" aria-labelledby="contact-title">
    <div class="h-wrap contact__grid">
      <div class="contact__copy" data-reveal-group>
        <div data-reveal>${label(c.label)}</div>
        <h2 class="sheet-h" id="contact-title" data-reveal>${rich(c.title)}</h2>
        <p class="lead" data-reveal>${c.lead}</p>
        <ul class="direct" role="list" data-reveal>
          <li><a href="mailto:${site.email}">${g('mail')}<span>${site.email}</span></a></li>
          <li><a href="https://wa.me/${site.wa}" rel="noopener">${g('device')}<span>WhatsApp · <span class="h-num">${site.phone}</span></span></a></li>
          <li><a href="${site.github}" rel="noopener">${g('arrow-up-right')}<span>github.com/AmarSELMANI</span></a></li>
        </ul>
      </div>
      <form class="inquiry" data-inquiry novalidate data-reveal
            data-wa="${site.wa}" data-email="${site.email}" data-subject="${esc(f.subject)}"
            data-t-hello="${esc(f.tHello)}" data-t-name="${esc(f.tName)}" data-t-needs="${esc(f.tNeeds)}"${f.lowerNeeds ? ' data-lower' : ''}>
        <label class="h-field"><span class="h-field__label">${f.name}</span><input class="h-input" name="name" autocomplete="name" placeholder="${esc(f.namePh)}"></label>
        <fieldset class="inquiry__needs">
          <legend class="h-field__label">${f.need}</legend>
          <div class="chips">${f.needs.map((n) => `<button type="button" class="h-chip" aria-pressed="false" data-need="${esc(n)}">${n}</button>`).join('')}</div>
        </fieldset>
        <label class="h-field"><span class="h-field__label">${f.message}</span><textarea class="h-input" name="message" rows="4" placeholder="${esc(f.messagePh)}" aria-describedby="inquiry-error"></textarea>
          <span class="h-field__error" id="inquiry-error" hidden>${g('alert')}${f.error}</span></label>
        <div class="inquiry__send">
          <button type="submit" class="h-btn h-btn--primary h-btn--lg" data-send="wa"><span>${f.wa}</span>${g('arrow-right')}</button>
          <button type="submit" class="h-link" data-send="mail">${f.mail}</button>
        </div>
        <p class="h-caption">${f.note}</p>
      </form>
    </div>
  </section>`;
}

function footer(t, L) {
  const f = t.footer, home = homeHref(L);
  return `
<footer class="foot" data-theme="dark">
  <div class="h-wrap">
    <div class="foot__grid">
      <div class="foot__brand">
        <a class="brand brand--lg" href="${home}"><span class="brand__first">Mohamed Amar</span><span class="brand__last">Selmani</span></a>
        <p>${f.bio}</p>
      </div>
      <nav class="foot__col" aria-label="${f.pages}"><p class="h-eyebrow">${f.pages}</p>
        <a class="h-link" href="${home}#work">${t.nav.work}</a><a class="h-link" href="${L.home}services.html">${t.nav.services}</a><a class="h-link" href="${home}#about">${t.nav.about}</a><a class="h-link" href="#contact">${t.nav.contact}</a></nav>
      <nav class="foot__col" aria-label="${f.demos}"><p class="h-eyebrow">${f.demos}</p>
        ${projects.map((pr, i) => `<a class="h-link" href="${projectHref(L, pr)}" data-cut>${f.demoNames[i]}</a>`).join('')}</nav>
      <nav class="foot__col" aria-label="${f.elsewhere}"><p class="h-eyebrow">${f.elsewhere}</p>
        <a class="h-link" href="mailto:${site.email}">E-mail</a><a class="h-link" href="https://wa.me/${site.wa}" rel="noopener">WhatsApp</a><a class="h-link" href="${site.github}" rel="noopener">GitHub</a></nav>
    </div>
    <p class="foot__end h-caption"><span>© ${site.year} ${site.name} · ${f.made}</span><a href="#top">${f.top} ${g('arrow-up')}</a></p>
  </div>
</footer>`;
}

const scripts = (L) => {
  const p = L.root;
  return `
<script src="${p}assets/vendor/gsap.min.js"></script>
<script src="${p}assets/vendor/ScrollTrigger.min.js"></script>
<script src="${p}assets/halation/glyphs.js"></script>
<script src="${p}assets/halation/halation-motion.js"></script>
<script src="${p}assets/site.js"></script>
<i id="pf-ready" hidden></i>
</body>
</html>
`;
};

// ------------------------------------------------------------------------ service drawings
// One small scene per service card, in ink and red pencil, showing the card's promise rather than a stock icon.
// Animated in site.css (paused while the card is off screen, still in calm mode), so each one is also a
// complete picture when it does not move. viewBox 320 × 200.
const rect = (x, y, w, h, rx, cls, extra = '') => `<rect${cls ? ` class="${cls}"` : ''} x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}${extra}/>`;
const delay = (s) => ` style="animation-delay:${s}s"`;
const art = (id, body) => `<svg class="art art--${id}" viewBox="0 0 320 200" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

// Websites: a film strip advances frame by frame through the browser, each frame a page layout ("moves like a film")
const filmFrames = [
  (x) => rect(x + 6, 72, 52, 28, 2, 'a-void') + `<circle class="a-lit" cx="${x + 47}" cy="80" r="3.5"/>` + rect(x + 6, 106, 38, 5, 2.5, 'a-void')
    + rect(x + 6, 116, 52, 3, 1.5, 'a-void a-dim') + rect(x + 6, 123, 44, 3, 1.5, 'a-void a-dim') + rect(x + 6, 134, 22, 8, 4, 'a-keyfill'),
  (x) => rect(x + 10, 80, 44, 6, 3, 'a-void') + rect(x + 16, 90, 32, 6, 3, 'a-void') + rect(x + 14, 104, 36, 3, 1.5, 'a-void a-dim')
    + rect(x + 21, 116, 22, 8, 4, 'a-keyfill') + [26, 32, 38].map((d) => `<circle class="a-void a-dim" cx="${x + d}" cy="140" r="1.6"/>`).join(''),
  (x) => rect(x + 6, 72, 24, 24, 2, 'a-void') + rect(x + 34, 72, 24, 24, 2, 'a-void a-dim') + rect(x + 6, 100, 24, 24, 2, 'a-void a-dim')
    + rect(x + 34, 100, 24, 24, 2, 'a-void') + rect(x + 6, 132, 40, 3, 1.5, 'a-void a-dim') + rect(x + 6, 139, 28, 3, 1.5, 'a-void a-dim'),
  (x) => `<circle class="a-voidline" cx="${x + 32}" cy="90" r="11"/><circle class="a-keyfill" cx="${x + 32}" cy="90" r="4"/>`
    + rect(x + 16, 110, 32, 4, 2, 'a-void') + rect(x + 20, 119, 24, 3, 1.5, 'a-void a-dim') + rect(x + 18, 130, 28, 9, 4.5, 'a-voidline'),
];
const film = () => {
  let holes = '';
  for (let x = 53; x < 640; x += 12) holes += rect(x, 56, 6, 5, 1.2, 'a-hole') + rect(x, 157, 6, 5, 1.2, 'a-hole');
  const frames = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = 56 + i * 72; return rect(x, 66, 64, 86, 1.5, 'a-lit') + filmFrames[i % 4](x); }).join('');
  return art('websites',
    rect(38, 22, 244, 156, 9, 'a-paper') + '<path d="M38 44h244"/>'
    + '<circle class="a-keyfill" cx="52" cy="33" r="3.2"/><circle cx="63" cy="33" r="3" stroke-width="1.5"/><circle cx="74" cy="33" r="3" stroke-width="1.5"/>'
    + rect(92, 28, 132, 10, 5, 'a-soft')
    + '<clipPath id="art-gate"><rect x="50" y="52" width="220" height="114"/></clipPath>'
    + `<g clip-path="url(#art-gate)">${rect(50, 52, 220, 114, 0, 'a-film')}<g class="art-web__strip">${holes}${frames}</g></g>`
    + rect(50, 52, 220, 114, 0, '')
    + '<path class="a-key" stroke-width="2.5" d="M124 72V62h10M186 62h10v10M124 146v10h10M186 156h10v-10"/>');
};

// Web apps: bars grow on a dashboard; the last one runs into the red limit and stops there ("rules that hold")
const ceiling = () => art('webapps',
  rect(38, 22, 244, 156, 9, 'a-paper') + '<path d="M92 22v156"/>'
  + rect(50, 38, 30, 6, 3, 'a-soft') + rect(50, 54, 24, 6, 3, 'a-ink') + rect(50, 70, 28, 6, 3, 'a-soft') + rect(50, 86, 20, 6, 3, 'a-soft')
  + rect(106, 36, 64, 7, 3.5, 'a-soft') + rect(106, 49, 40, 4, 2, 'a-soft')
  + '<path d="M106 160h162"/>'
  + [[114, 38], [140, 54], [166, 30], [192, 62]].map(([x, h], i) => rect(x, 160 - h, 18, h, 2, 'a-ink art-app__bar', delay(i * 0.12))).join('')
  + rect(218, 84, 18, 76, 2, 'art-app__push')
  + '<path class="a-key art-app__ceil" d="M104 84h146" stroke-dasharray="5 6"/>'
  + `<path class="a-key art-app__shackle" d="M259 82v-4.5a4.5 4.5 0 0 1 9 0V82"/>${rect(256, 82, 15, 11, 2.5, 'a-keyfill')}`);

// Mobile apps: the business sends one update and the iPhone and the Android phone show it at the same moment
const handset = (ox, ios) => rect(ox, 20, 72, 160, 14, 'a-paper')
  + (ios ? rect(ox + 22, 26, 28, 7, 3.5, 'a-ink') : `<circle class="a-ink" cx="${ox + 36}" cy="29.5" r="3"/>`)
  + rect(ox + 10, 44, 32, 6, 3, 'a-soft') + `<circle cx="${ox + 58}" cy="47" r="4" stroke-width="1.5"/>`
  + `<g class="art-mob__new">${rect(ox + 8, 58, 56, 22, 5, 'a-paper a-keyline')}${rect(ox + 14, 65, 8, 8, 2, 'a-keyfill')}${rect(ox + 27, 65, 30, 3.5, 1.75, 'a-ink')}${rect(ox + 27, 72, 20, 3, 1.5, 'a-soft')}</g>`
  + `<g stroke-width="1.5">${[86, 110, 134].map((y) => rect(ox + 8, y, 56, 20, 5, '') + rect(ox + 14, y + 6, 8, 8, 2, 'a-soft') + rect(ox + 27, y + 8.5, 26, 3, 1.5, 'a-soft')).join('')}</g>`
  + `<path class="a-softline" d="M${ox + 8} 161h56"/>` + [20, 36, 52].map((d) => `<circle class="a-soft" cx="${ox + d}" cy="170" r="2"/>`).join('')
  + `<circle class="a-keyfill art-mob__badge" cx="${ox + 66}" cy="24" r="6"/>`;
const phones = () => art('mobile',
  '<path class="art-mob__wire" d="M146 100H106M174 100H214" stroke-width="1.5" stroke-dasharray="2 5"/>'
  + handset(34, true) + handset(214, false)
  + rect(146, 86, 28, 12, 3, 'a-paper') + rect(146, 102, 28, 12, 3, 'a-paper')
  + '<circle class="a-keyfill art-mob__led" cx="152" cy="92" r="1.8"/><circle class="a-ink" cx="152" cy="108" r="1.8"/>'
  + '<path stroke-width="1.5" d="M158 92h10M158 108h10M160 114v10M150 124h20"/>'
  + '<circle class="a-keyfill art-mob__pkt art-mob__pkt--l" cx="146" cy="100" r="3.2"/><circle class="a-keyfill art-mob__pkt art-mob__pkt--r" cx="174" cy="100" r="3.2"/>');

// AI assistants: a question comes in, the source line is found and circled in the document, the answer cites it
const docs = () => art('ai',
  '<path class="a-paper" d="M40 24h82l22 22v130H40z"/><path d="M122 24v22h22"/>'
  + rect(52, 38, 44, 6, 3, 'a-ink')
  + [[58, 78], [70, 70], [82, 80], [94, 64], [106, 74], [118, 80], [130, 58], [142, 76], [154, 48]].map(([y, w]) => rect(52, y, w, 4, 2, y === 106 ? 'a-ink' : 'a-soft')).join('')
  + rect(46, 52, 92, 12, 3, 'art-ai__scan')
  + '<path class="a-key art-ai__loop" pathLength="1" stroke-width="2.5" d="M58 101C70 96 118 95 133 102C145 108 128 117 92 118C62 119 45 114 47 107C49 101 62 98 76 97"/>'
  + '<path class="a-key art-ai__link" pathLength="1" stroke-width="1.75" d="M137 110C152 110 154 128 168 128"/><path class="a-key art-ai__head" stroke-width="1.75" d="M163 123.5l5.5 4.5-5.5 4.5"/>'
  + `<g class="art-ai__q">${rect(192, 30, 90, 26, 13, 'a-ink')}${rect(204, 38, 56, 4, 2, 'a-paperfill')}${rect(204, 45, 38, 4, 2, 'a-paperfill')}</g>`
  + `<g class="art-ai__a">${rect(170, 66, 112, 98, 14, 'a-paper')}</g>`
  + `<g class="art-ai__dots">${[190, 201, 212].map((x, i) => `<circle class="a-ink art-ai__dot" cx="${x}" cy="84" r="3"${delay(i * 0.15)}/>`).join('')}</g>`
  + [[82, 84], [94, 74], [106, 88], [118, 58]].map(([y, w], i) => rect(184, y, w, 4, 2, 'a-soft art-ai__line', delay(i * 0.18))).join('')
  + `<g class="art-ai__cite">${rect(184, 136, 40, 16, 8, 'a-keyfill')}<path class="a-onkey" d="M192 140h5l2.5 2.5V148H192z"/>${rect(203, 142.5, 14, 3, 1.5, 'a-onkeyfill')}</g>`);

const ART = { websites: film(), webapps: ceiling(), mobile: phones(), ai: docs() };

// ------------------------------------------------------------------------ home
function home(t) {
  const h = t.home, L = loc(t), p = L.root;
  const prints = projects.map((pr, i) => {
    const c = h.projects[pr.id];
    return `
        <a class="print" href="${projectHref(L, pr)}" data-cut data-i="${i}" aria-label="${esc(c.title)}">
          <span class="print__mat">${mock({ ...pr.mock, url: pr.url }, p, { alt: c.alt, eager: i === 0 })}</span>
        </a>`;
  }).join('');
  const captions = projects.map((pr, i) => {
    const c = h.projects[pr.id];
    return `
          <div class="cap" data-i="${i}"${i ? ' hidden' : ''}>
            <p class="cap__kind h-eyebrow">${c.kind}</p>
            <h3 class="cap__title">${c.title}</h3>
            <p class="cap__line">${c.line}</p>
            <a class="h-link h-link--key" href="${projectHref(L, pr)}" data-cut>${h.table.open}</a>
          </div>`;
  }).join('');
  return `${head(t, L, h)}
<body data-page="home" id="top">
${nav(t, L, 'home')}
<main id="main">

  <!-- Hero: one sentence, one word circled -->
  <section class="hero" data-ambient="light">
    <div class="h-wrap hero__inner" data-reveal-group>
      <h1 class="hero__title">
        <span class="hero__l1" data-reveal>${esc(h.hero.l1)}</span>
        <span class="hero__l2" data-reveal>${rich(h.hero.l2)}</span>
      </h1>
      <p class="hero__sub" data-reveal>${rich(h.hero.sub)}</p>
      <div class="hero__cta" data-reveal>
        <a class="h-btn h-btn--primary h-btn--lg" href="services.html" data-cut><span>${h.hero.cta}</span>${g('arrow-right')}</a>
        <a class="btn-ink" href="#work">${h.hero.work}</a>
      </div>
    </div>
  </section>

  <!-- Work: prints on a light table, sized so the title, the print and its caption share one screen -->
  <section class="table" id="work" aria-roledescription="carousel" aria-labelledby="work-title">
    <div class="h-wrap table__head" data-reveal-group>
      <div data-reveal>${label(h.table.label)}</div>
      <h2 class="sheet-h" id="work-title" data-reveal>${rich(h.table.title)}</h2>
      <p class="table__hint h-caption" data-reveal>${h.table.hint}</p>
    </div>
    <div class="table__stage" data-table tabindex="0" data-of="${esc(JSON.stringify(projects.map((pr) => h.projects[pr.id].title)))}">${prints}
    </div>
    <div class="h-wrap table__bar">
      <button class="arrow" type="button" data-prev aria-label="${h.table.prev}">${g('arrow-left')}</button>
      <div class="table__caps" aria-live="polite">${captions}
      </div>
      <button class="arrow" type="button" data-next aria-label="${h.table.next}">${g('arrow-right')}</button>
    </div>
    <p class="h-sr" data-table-status aria-live="polite"></p>
  </section>

  <!-- Numbers -->
  <section class="counts" aria-label="${t.work.facts}">
    <div class="h-wrap counts__row" data-assemble>
      ${h.counts.map((c, i) => `<div class="count" data-part="${i % 2 ? 'from-top' : 'from-bottom'}"><span class="count__n">${c.text ? c.text : `<span data-count="${c.n}">${c.n}</span>${c.suffix}`}</span><span class="count__l">${c.label}</span></div>`).join('\n      ')}
    </div>
  </section>

  <!-- Services: four prints pinned to the wall, each with a small animated drawing of its promise -->
  <section class="svc" aria-labelledby="svc-title">
    <div class="h-wrap">
      <div class="svc__head" data-reveal-group>
        <div data-reveal>${label(h.services.label)}</div>
        <h2 class="sheet-h" id="svc-title" data-reveal>${rich(h.services.title)}</h2>
      </div>
      <div class="svc__grid">
        ${h.services.cards.map((c) => `
        <article class="card" data-assemble data-light>
          <a class="card__link" href="services.html#${c.id}" data-cut>
            <span class="card__art" data-part="develop">${ART[c.id]}</span>
            <span class="card__tag" data-part="from-start"><span class="mark mark--u" data-mark="underline">${c.tag}</span></span>
            <span class="card__pitch" data-part="from-bottom">${c.pitch}</span>
            <span class="card__body" data-part="from-bottom">${c.body}</span>
            <span class="card__foot" data-part="scale">${h.services.more}${g('arrow-right')}</span>
          </a>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <!-- About -->
  <section class="about" id="about" data-ambient="light" aria-labelledby="about-title">
    <div class="h-wrap about__grid">
      <div class="about__printwrap" data-reveal="rise"><figure class="about__print">
        <span class="tape" aria-hidden="true"></span>
        <img src="${p}img/portrait-halation.webp" alt="${h.about.alt}" width="742" height="928" loading="lazy" decoding="async">
      </figure></div>
      <div class="about__copy" data-reveal-group>
        <div data-reveal>${label(h.about.label)}</div>
        <h2 class="sheet-h" id="about-title" data-reveal>${rich(h.about.title)}</h2>
        <p class="about__role" data-reveal>${h.about.role}</p>
        ${h.about.body.map((b) => `<p class="about__p" data-reveal>${b}</p>`).join('\n        ')}
        <ul class="chips chips--static" role="list" data-reveal>${h.about.stack.map((s) => `<li class="h-chip">${s}</li>`).join('')}</ul>
        <p class="about__actions" data-reveal><a class="btn-ink" href="${site.github}" rel="noopener">${h.about.github}${g('arrow-up-right')}</a><a class="h-link h-link--key" href="#contact">${t.nav.talk}</a></p>
      </div>
    </div>
  </section>
${contact(t)}
</main>
${footer(t, L)}
${scripts(L)}`;
}

// ------------------------------------------------------------------------ services
function services(t) {
  const s = t.services, L = loc(t, 'services.html'), p = L.root;
  const panelMock = {
    websites: mock({ ...byId.hypertech.mock, url: byId.hypertech.url }, p),
    webapps: mock({ ...byId.naftal.mock, url: byId.naftal.url }, p),
    mobile: mock(byId.b2b.mock, p),
    ai: mock({ ...byId.marine.mock, url: byId.marine.url }, p),
  };
  // both lists are in the page; html[data-cur] (set before first paint, see head()) shows one
  const one = (cur, id) => site.prices[cur][id] == null
    ? `<span class="cur-${cur}"><span class="price__v price__v--ask">${s.onRequest}</span></span>`
    : `<span class="cur-${cur}"><span class="price__from h-eyebrow">${s.from}</span><span class="price__v h-num">${t.money[cur](site.prices[cur][id])}</span></span>`;
  const price = (id) => one('eur', id) + one('dzd', id);
  const proof = (items) => `${s.seen}${t.lang === 'fr' ? ' :' : ':'} ` + items.map(([n, id]) => (id ? `<a href="${projectHref(L, byId[id])}" data-cut>${n}</a>` : n)).join(', ');
  return `${head(t, L, s)}
<body data-page="services" id="top">
${nav(t, L, 'services')}
<main id="main">

  <!-- Split hero: title left, a fan of phones right -->
  <section class="svhero" data-ambient="light">
    <div class="h-wrap svhero__grid">
      <div class="svhero__copy" data-reveal-group>
        <p class="label label--key h-eyebrow" data-reveal>${s.hero.label}</p>
        <h1 class="sheet-h sheet-h--xl" data-reveal>${rich(s.hero.title)}</h1>
        <p class="lead" data-reveal>${s.hero.lead}</p>
      </div>
      <div class="fan" data-assemble aria-hidden="true">
        ${[['img/b2b-catalog.webp', 420, 909], ['img/naftal-ai-phone-v2.webp', 780, 1410], ['img/marine-chart-phone.webp', 780, 1410]].map(([src, w, h], i) => `<div class="fan__slot fan__${i}"><div class="mock mock--phone" style="--ar:${w} / ${h}" data-part="${['from-start', 'from-bottom', 'from-end'][i]}"><div class="mock__screen"><img src="${p}${src}" alt="" width="${w}" height="${h}" decoding="async"${i === 1 ? ' fetchpriority="high"' : ''}></div></div></div>`).join('')}
      </div>
    </div>
  </section>

  <!-- Tabs: one service at a time -->
  <section class="tabs-sec" aria-label="${s.tablist}">
    <div class="h-wrap">
      <div class="curbar">
        <p class="curbar__label h-eyebrow" id="cur-label">${s.currency.label}</p>
        <div class="curseg" role="group" aria-labelledby="cur-label" data-currency>
          <button type="button" data-cur="eur" aria-pressed="true">${s.currency.eur}</button>
          <button type="button" data-cur="dzd" aria-pressed="false">${s.currency.dzd}</button>
        </div>
        <p class="curbar__note h-caption">${s.currency.note}</p>
      </div>
      <div class="seg" role="tablist" aria-label="${s.tablist}" data-tabs>
        ${s.items.map((it, i) => `<button role="tab" type="button" id="tab-${it.id}" aria-controls="${it.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${it.tab}</button>`).join('')}
      </div>
      ${s.items.map((it, i) => `
      <article class="panel" role="tabpanel" id="${it.id}" aria-labelledby="tab-${it.id}" tabindex="0"${i ? ' hidden' : ''}>
        <div class="panel__img">${panelMock[it.id]}</div>
        <div class="panel__copy">
          <p class="label label--key h-eyebrow">${it.tag}</p>
          <h2 class="panel__pitch">${it.pitch}</h2>
          <p class="panel__body">${it.body}</p>
          <p class="h-eyebrow panel__inc">${s.includes}</p>
          <ul class="ticks" role="list">${it.list.map((x) => `<li>${g('check')}<span>${x}</span></li>`).join('')}</ul>
          <p class="panel__proof h-caption">${proof(it.proof)}</p>
          <div class="panel__foot">
            <p class="price">${price(it.id)}</p>
            <div class="panel__cta">
              <a class="h-btn h-btn--primary" href="https://wa.me/${site.wa}?text=${encodeURIComponent(s.waText(it.tag))}" rel="noopener"><span>${s.cta}</span>${g('arrow-right')}</a>
              <a class="h-link" href="mailto:${site.email}?subject=${encodeURIComponent(it.tag)}">${s.email}</a>
            </div>
          </div>
        </div>
      </article>`).join('')}
    </div>
  </section>

  <!-- Process: four frames on a contact sheet, numbers circled as you scroll -->
  <section class="process" aria-labelledby="process-title">
    <div class="h-wrap">
      <div data-reveal-group>
        <div data-reveal>${label(s.process.label)}</div>
        <h2 class="sheet-h" id="process-title" data-reveal>${rich(s.process.title)}</h2>
      </div>
      <ol class="frames" role="list">
        ${s.process.steps.map(([k, d], i) => `<li class="frame" data-reveal="rise"><span class="frame__no"><span class="mark" data-mark="circle">${i + 1}</span></span><span class="frame__t">${k}</span><span class="frame__d">${d}</span></li>`).join('\n        ')}
      </ol>
    </div>
  </section>

${contact(t)}
</main>
${footer(t, L)}
${scripts(L)}`;
}

// ------------------------------------------------------------------------ project description pages
// work/<slug>/: what the project is, before the demo (the B2B demo has its own such page). Shots: establishing
// (the pitch and the way in) → the print on the light table → numbers → what it does, as pinned prints →
// more screens → try it / my part (two-shot) → the demo or the next project → contact → credits.
function workPage(t, pr) {
  const L = loc(t, pr.page, 2), p = L.root, w = t.work, c = t.pages[pr.id], h = t.home.projects[pr.id];
  const live = pr.live ? pr.live[t.lang] : null;
  const go = live ? { href: live, label: w.visit, ext: true } : { href: p + pr.demo, label: w.open, ext: false };
  const goA = (cls, inner) => `<a class="${cls}" href="${go.href}"${go.ext ? ' target="_blank" rel="noopener"' : ' data-cut'}>${inner}${go.ext ? `<span class="h-sr"> (${w.newTab})</span>` : ''}</a>`;
  const goGlyph = g(go.ext ? 'arrow-up-right' : 'arrow-right');
  const extra = shots[pr.id] || [];
  const next = projects[(projects.indexOf(pr) + 1) % projects.length];
  return `${head(t, L, c)}
<body data-page="work" id="top">
${nav(t, L, 'work')}
<main id="main">

  <!-- Establishing: what it is, and the way in -->
  <section class="hero hero--work" data-ambient="light">
    <div class="h-wrap hero__inner" data-reveal-group>
      <p class="hero__kicker h-eyebrow" data-reveal>${c.kicker}</p>
      <h1 class="hero__title">
        <span class="hero__l1" data-reveal>${esc(c.l1)}</span>
        <span class="hero__l2" data-reveal>${rich(c.l2)}</span>
      </h1>
      <p class="hero__sub" data-reveal>${c.sub}</p>
      <div class="hero__cta" data-reveal>
        ${goA('h-btn h-btn--primary h-btn--lg', `<span>${go.label}</span>${goGlyph}`)}
        <a class="btn-ink" href="${homeHref(L)}#work" data-cut>${w.back}</a>
      </div>
    </div>
  </section>

  <!-- The print on the light table -->
  <section class="pj-print">
    <div class="h-wrap"><div class="pj-print__mat" data-reveal="rise"><span class="print__mat">${mock({ ...pr.mock, url: pr.url }, p, { alt: h.alt, eager: true })}</span></div></div>
  </section>

  <!-- Numbers -->
  <section class="counts" aria-label="${w.facts}">
    <div class="h-wrap counts__row" data-assemble>
      ${c.facts.map((f, i) => `<div class="count" data-part="${i % 2 ? 'from-top' : 'from-bottom'}"><span class="count__n">${f.text ? f.text : `<span data-count="${f.n}">${f.n}</span>${f.suffix || ''}`}</span><span class="count__l">${f.label}</span></div>`).join('\n      ')}
    </div>
  </section>

  <!-- What it does: four prints pinned to the wall -->
  <section class="svc" aria-labelledby="does-title">
    <div class="h-wrap">
      <div class="svc__head" data-reveal-group>
        <div data-reveal>${label(esc(h.title))}</div>
        <h2 class="sheet-h" id="does-title" data-reveal>${w.does}</h2>
      </div>
      <div class="svc__grid">
        ${c.does.map((d) => `
        <article class="card" data-assemble>
          <div class="card__link">
            <span class="card__tag" data-part="from-start"><span class="mark mark--u" data-mark="underline">${d.tag}</span></span>
            <span class="card__pitch" data-part="from-bottom">${d.pitch}</span>
            <span class="card__body" data-part="from-bottom">${d.body}</span>
          </div>
        </article>`).join('')}
      </div>
    </div>
  </section>
${extra.length ? `
  <!-- More screens -->
  <section class="pj-shots" aria-label="${w.shots}">
    <div class="h-wrap pj-shots__grid">
      ${extra.map((s, i) => `<figure class="pj-shot" data-reveal="rise"><span class="print__mat">${mock({ kind: 'browser', src: s.src, w: s.w, h: s.h, pos: '0 0', url: s.url }, p, { alt: c.shotAlts[i] })}</span><figcaption class="h-caption">${c.shotAlts[i]}</figcaption></figure>`).join('\n      ')}
    </div>
  </section>` : ''}

  <!-- Try it, and my part -->
  <section class="pj-try" aria-labelledby="try-title">
    <div class="h-wrap pj-try__grid">
      <div data-reveal-group>
        <h2 class="sheet-h" id="try-title" data-reveal>${w[c.tryTitle]}</h2>
        <ol class="pj-steps" role="list" data-reveal>${c.try.map((s) => `<li><span>${rich(s)}</span></li>`).join('')}</ol>
        <p class="pj-try__go" data-reveal>${goA('h-link h-link--key', go.label)}</p>
      </div>
      <div class="pj-role" data-reveal-group>
        <h3 data-reveal>${w.role}</h3>
        ${c.role.map((r) => `<p data-reveal>${r}</p>`).join('\n        ')}
        <h3 data-reveal>${w.stack}</h3>
        <ul class="chips chips--static" role="list" data-reveal>${c.stack.map((s) => `<li class="h-chip">${s}</li>`).join('')}</ul>
        ${c.note ? `<p class="pj-note" data-reveal>${c.note}</p>` : ''}
      </div>
    </div>
  </section>

  <!-- The way in again, or on to the next project -->
  <nav class="pj-next" aria-label="${w.next}">
    <div class="h-wrap pj-next__in">
      ${goA('pj-next__go', `<span class="h-eyebrow">${esc(h.title)}</span><span class="pj-next__t">${go.label}${goGlyph}</span>`)}
      <a class="pj-next__go" href="${projectHref(L, next)}" data-cut><span class="h-eyebrow">${w.next}</span><span class="pj-next__t">${t.home.projects[next.id].title}${g('arrow-right')}</span></a>
    </div>
  </nav>
${contact(t)}
</main>
${footer(t, L)}
${scripts(L)}`;
}

// ------------------------------------------------------------------------ 404
// GitHub Pages serves it at any address, however deep, so every link starts from the site root.
function missingPage(t) {
  const L = { root: '/', home: '/', path: null }, m = t.missing;
  return `${head(t, L, { title: m.title, description: m.sub })}
<body data-page="work" id="top">
${nav(t, L, 'missing')}
<main id="main">
  <section class="hero hero--work" data-ambient="light">
    <div class="h-wrap hero__inner" data-reveal-group>
      <p class="hero__kicker h-eyebrow" data-reveal>${m.kicker}</p>
      <h1 class="hero__title">
        <span class="hero__l1" data-reveal>${esc(m.l1)}</span>
        <span class="hero__l2" data-reveal>${rich(m.l2)}</span>
      </h1>
      <p class="hero__sub" data-reveal>${m.sub}</p>
      <div class="hero__cta" data-reveal>
        <a class="h-btn h-btn--primary h-btn--lg" href="/"><span>${m.home}</span>${g('arrow-right')}</a>
        <a class="btn-ink" href="/#work">${t.home.hero.work}</a>
      </div>
    </div>
  </section>
${contact(t)}
</main>
${footer(t, L)}
${scripts(L)}`;
}

// ------------------------------------------------------------------------ write
// Cache version: bump when the demo pages or the stylesheets/scripts change, so no browser keeps a stale copy.
const V = '16';
// Pages open the edition of a demo in their own language where there is one (fr.html, it.html next to
// index.html); the Marine Bot demo has no Italian edition, so Italian pages open the English one.
const DEMOS = { en: [], fr: ['naftal-b2b', 'marine-bot'], it: ['naftal-b2b'] };
const ownDemos = (lang) => (html) => DEMOS[lang].reduce((h, d) => h.replaceAll(`demos/${d}/"`, `demos/${d}/${lang}.html"`), html);
const bust = (html) => html
  .replace(/(demos\/(?:naftal-b2b|marine-bot)\/(?:(?:fr|it)\.html)?)"/g, `$1?v=${V}"`)
  .replace(/(assets\/[\w\/.-]+\.(?:css|js))"/g, `$1?v=${V}"`);

for (const lang of Object.keys(LANGS)) {
  const t = T[lang];
  const dir = join(root, LANGS[lang].dir);
  await mkdir(dir, { recursive: true });
  const localise = ownDemos(lang);
  await writeFile(join(dir, 'index.html'), bust(localise(home(t))));
  await writeFile(join(dir, 'services.html'), bust(localise(services(t))));
  const pages = projects.filter((pr) => pr.page.startsWith('work/'));
  for (const pr of pages) {
    await mkdir(join(dir, pr.page), { recursive: true });
    await writeFile(join(dir, pr.page, 'index.html'), bust(localise(workPage(t, pr))));
  }
  console.log(`${lang}: index.html, services.html, ${pages.map((pr) => pr.page).join(', ')}`);
}

await writeFile(join(root, '404.html'), bust(missingPage(T.en)));

// Every page in every language, each naming its translations; then the B2B and Marine Bot pages, which are
// written by hand and keep their other editions beside the English one.
const paths = ['', 'services.html', ...projects.filter((pr) => pr.page.startsWith('work/')).map((pr) => pr.page)];
const demoUrls = (d) => Object.fromEntries(Object.keys(LANGS).filter((l) => l === 'en' || DEMOS[l].includes(d))
  .map((l) => [l, `${site.url}demos/${d}/${l === 'en' ? '' : `${l}.html`}`]));
const groups = [
  ...paths.map((path) => Object.fromEntries(Object.keys(LANGS).map((l) => [l, urlOf(l, path)]))),
  ...['naftal-b2b', 'marine-bot'].map(demoUrls),
];
const entry = (loc, urls) => `  <url><loc>${loc}</loc>${Object.entries(urls).map(([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`).join('')}</url>`;
const entries = groups.flatMap((urls) => Object.values(urls).map((loc) => entry(loc, urls)));
await writeFile(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`);
await writeFile(join(root, 'robots.txt'), `User-agent: *
Disallow: /archive/

Sitemap: ${site.url}sitemap.xml
`);
console.log(`404.html, robots.txt, sitemap.xml (${entries.length} pages)`);
