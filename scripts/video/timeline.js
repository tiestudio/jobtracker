// Timeline for the Job Tracker explainer. Everything on screen is a function
// of t (seconds), except the real extension UI in the iframes, which is driven
// by real DOM events fired at fixed times (see ACTIONS). render.mjs steps t
// frame by frame on a virtual clock; opening video.html in a browser plays it
// in real time as a preview (add ?captions=1 to see captions).
import { CAPTIONS, DURATION } from './captions.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const E = {
  lin: (p) => p,
  inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  out: (p) => 1 - Math.pow(1 - p, 3),
  in: (p) => p * p * p,
  back: (p) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
};
const seg = (t, a, b) => clamp((t - a) / (b - a));
// 0 → 1 → 0 envelope for something shown between a and b.
const env = (t, a, b, fi = 0.6, fo = 0.6) => Math.min(E.out(seg(t, a, a + fi)), 1 - E.in(seg(t, b - fo, b)));
const css = (el, o) => Object.assign(el.style, o);

const params = new URLSearchParams(location.search);
const VIRTUAL = !!window.__virtual;
const SHOW_CAPTIONS = params.get('captions') === '1';

// ---------------------------------------------------------------- frames
const F = { sp: $('#sp'), dashA: $('#dashA'), dashB: $('#dashB') };
const doc = (k) => F[k].contentDocument;
const win = (k) => F[k].contentWindow;
let SS = 1; // preview scale of the stage

const W = 1320, H = 880; // natural browser window size

// ---------------------------------------------------------------- postings
const POSTINGS = {
  brightwave: {
    color: '#5B4BDB', initial: 'B', company: 'Brightwave', host: 'careers.brightwave.example',
    path: '/jobs/senior-product-designer', title: 'Senior Product Designer',
    chips: ['Remote (Europe)', 'Full-time', 'Design', '€70k – €85k'],
    body: `<h2>About the role</h2><p>Brightwave is looking for a Senior Product Designer to shape how thousands of small teams plan their week. You'll own end-to-end flows, from research to polished UI, and work closely with product and engineering.</p>
      <h2>What you'll do</h2><ul><li>Lead design for our planning and scheduling features</li><li>Run discovery with customers and turn insights into prototypes</li><li>Contribute to and grow our design system</li></ul>
      <h2>What we're looking for</h2><ul><li>5+ years designing web products</li><li>A portfolio that shows your process, not just the result</li></ul>`,
  },
  lumen: {
    color: '#0E9F7E', initial: 'L', company: 'Lumen Health', host: 'jobs.lumenhealth.example',
    path: '/senior-ux-designer', title: 'Senior UX Designer',
    chips: ['London, UK', 'Hybrid', 'Full-time', 'Product'],
    body: `<h2>About Lumen Health</h2><p>We build tools that help clinics spend less time on paperwork and more time with patients.</p>
      <h2>The role</h2><p>As a Senior UX Designer you'll own the patient check-in experience across web and mobile, working with a small, senior team.</p>
      <h2>You'll bring</h2><ul><li>Experience designing for complex, regulated products</li><li>Strong interaction and prototyping skills</li><li>Clear communication with clinicians and engineers</li></ul>`,
  },
};
function posting(p) {
  return `<div class="jp">
    <div class="jp-top"><div class="jp-brand"><div class="jp-mark" style="background:${p.color}">${p.initial}</div>${p.company}</div>
      <span>Product</span><span>About</span><span style="color:${p.color};font-weight:600">Careers</span></div>
    <div class="jp-body">
      <div class="jp-crumb">Careers › Open roles › Design</div>
      <h1>${p.title}</h1>
      <div class="chips2">${p.chips.map((c) => `<span class="chip2">${c}</span>`).join('')}</div>
      <div class="jp-actions"><span class="jp-btn" style="background:${p.color};color:#fff">Apply now</span><span class="jp-btn" style="border:1px solid #D0D7DE;background:#fff">Share</span></div>
      <div class="jp-card">${p.body}</div>
    </div></div>`;
}
$('#pgBright').innerHTML = posting(POSTINGS.brightwave);
$('#pgLumen').innerHTML = posting(POSTINGS.lumen);
const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

// ---------------------------------------------------------------- static scene content
const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/><path d="M3 3l18 18"/></svg>',
  server: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M3 3l18 18"/></svg>',
  ad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7.5 15l2-6 2 6M8.2 13h2.6M14 9v6h1.5a3 3 0 0 0 0-6z"/><path d="M3 3l18 18"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>',
};
$('#introChips .chips').innerHTML = [
  [ICON.check, 'Free'], [ICON.check, 'Works in Chrome'], [ICON.check, 'No account needed'],
].map(([i, l]) => `<span class="chip">${i}${l}</span>`).join('');
$('#privChips').innerHTML = [
  [ICON.user, 'No account'], [ICON.server, 'No servers'], [ICON.ad, 'No ads'], [ICON.eye, 'No tracking'],
].map(([i, l]) => `<span class="chip">${i}${l}</span>`).join('');

// Hook: the mess of tabs, notes, emails and half-filled spreadsheets.
const MESS = [
  { x: 120, y: 110, r: -6, html: `<div class="m-tab"><b style="background:#5B4BDB"></b>Senior Designer – Acme Corp…</div>` },
  { x: 640, y: 70, r: 4, html: `<div class="m-note">Did I already apply here??</div>` },
  { x: 1330, y: 90, r: -3, html: `<div class="m-mail"><div class="from"><i></i>Northwind Labs</div><div class="sub">Re: Your application</div></div>` },
  { x: 1650, y: 300, r: 7, html: `<div class="m-note">Which CV did I send them?</div>` },
  { x: 60, y: 225, r: -4, html: `<div class="m-sheet"><span class="h">Company</span><span class="h">Role</span><span class="h">Date</span><span class="h">Status</span><span>Tidepool</span><span>UX Res…</span><span>21/11</span><span class="q">???</span><span>Orbit</span><span></span><span>?</span><span></span></div>` },
  { x: 1560, y: 610, r: -5, html: `<div class="m-tab"><b style="background:#0E9F7E"></b>Careers | Lumen Health</div>` },
  { x: 140, y: 760, r: -8, html: `<div class="m-note">Follow up… when?</div>` },
  { x: 560, y: 880, r: 3, html: `<div class="m-tab"><b style="background:#E0663A"></b>UX Lead – Harbor Analytics</div>` },
  { x: 1080, y: 860, r: -4, html: `<div class="m-mail"><div class="from"><i></i>Copperleaf</div><div class="sub">Can we schedule a call?</div></div>` },
  { x: 1640, y: 880, r: 6, html: `<div class="m-note">Salary? Link??</div>` },
  { x: 950, y: 150, r: -7, html: `<div class="m-tab"><b style="background:#2B7FD9"></b>Product Designer – Orbit…</div>` },
  { x: 420, y: 240, r: 8, html: `<div class="m-tab"><b style="background:#C2185B"></b>Job board – 1,204 results</div>` },
];
const hook = $('#hook');
MESS.forEach((m, i) => {
  const el = document.createElement('div');
  el.className = 'mess';
  el.innerHTML = m.html;
  hook.appendChild(el);
  m.el = el;
  m.ph = i * 1.7;
});
function kinLine(top, words) {
  const el = document.createElement('div');
  el.className = 'kin';
  el.style.top = top + 'px';
  el.innerHTML = words.map((w) => `<span class="w${w.startsWith('*') ? ' accent' : ''}">${w.replace('*', '')} </span>`).join('');
  hook.appendChild(el);
  return $$('.w', el);
}
const K1 = kinLine(400, ['Applying', 'for', 'jobs', 'is', 'hard', 'enough.']);
const K2 = kinLine(510, ['Tracking', 'it', 'shouldn’t', 'be', 'a', '*second', '*job.']);

// Storage: the Google Sheet rows.
const SHEET_ROWS = [
  ['Date', 'Company', 'Role', 'Status'],
  ['02/12/2026', 'Brightwave', 'Senior Product Designer', 'Applied'],
  ['28/11/2026', 'Northwind Labs', 'Product Designer', 'Interview'],
  ['27/11/2026', 'Lumen Health', 'Senior UX Designer', 'Interview'],
  ['25/11/2026', 'Fernhill Studio', 'Design Lead', 'Applied'],
  ['24/11/2026', 'Orbit Payments', 'Product Designer', 'No answer'],
  ['21/11/2026', 'Tidepool', 'UX Researcher', 'Rejected'],
  ['19/11/2026', 'Copperleaf', 'Senior Product Designer', 'Offer'],
  ['18/11/2026', 'Bluebird Travel', 'UI Designer', 'Applied'],
];
const gsGrid = $('#gsGrid');
const GS_CELLS = [];
SHEET_ROWS.forEach((row, i) => {
  const cells = [`<span class="n">${i + 1}</span>`, ...row.map((c) => `<span class="${i === 0 ? 'h' : ''}">${c}</span>`)];
  gsGrid.insertAdjacentHTML('beforeend', cells.join(''));
  GS_CELLS.push($$('span', gsGrid).slice(-5));
});

// ---------------------------------------------------------------- geometry helpers
// Resolve a target to a point in stage coordinates.
//   { f: 'sp'|'dashA'|'dashB'|null, q: selector | (doc) => element, ax, ay, dx, dy }
function elOf(tg) {
  const d = tg.f ? doc(tg.f) : document;
  return typeof tg.q === 'function' ? tg.q(d) : d.querySelector(tg.q);
}
function rectOf(tg) {
  const el = elOf(tg);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!tg.f) return { x: r.left / SS, y: r.top / SS, w: r.width / SS, h: r.height / SS };
  const fr = F[tg.f].getBoundingClientRect();
  const k = fr.width / F[tg.f].offsetWidth;
  return { x: (fr.left + r.left * k) / SS, y: (fr.top + r.top * k) / SS, w: (r.width * k) / SS, h: (r.height * k) / SS };
}
const lastPt = new Map();
function pointOf(tg) {
  if ('x' in tg && !tg.q) return { x: tg.x, y: tg.y };
  const r = rectOf(tg);
  if (!r) return lastPt.get(tg) || { x: 960, y: 540 };
  const p = { x: r.x + r.w * (tg.ax ?? 0.5) + (tg.dx || 0), y: r.y + r.h * (tg.ay ?? 0.5) + (tg.dy || 0) };
  lastPt.set(tg, p);
  return p;
}

// ---------------------------------------------------------------- camera
// The browser window is drawn at natural size and moved by a camera:
// window point (fx, fy) lands on stage point (cx, cy) at scale s.
const BASE = { s: 1.06, fx: W / 2, fy: H / 2, cx: 960, cy: 532 };
let camNow = { ...BASE, tx: 0, ty: 0 };
const CAM = [];
const cam = (t0, t1, to) => CAM.push({ t0, t1, to });
function resolveFocus(k) {
  // Focus given as a target: convert its stage point to window coordinates
  // with the camera transform currently applied (cached once resolved).
  if (k.resolved) return k.resolved;
  const to = { ...k.to };
  if (to.f) {
    const p = pointOf(to.f);
    to.fx = (p.x - camNow.tx) / camNow.s + (to.fdx || 0);
    to.fy = (p.y - camNow.ty) / camNow.s + (to.fdy || 0);
  }
  k.resolved = to;
  return to;
}
function cameraAt(t) {
  let st = { ...BASE };
  for (const k of CAM) {
    if (t < k.t0) break;
    const to = { ...st, ...resolveFocus(k) };
    const p = E.inOut(seg(t, k.t0, k.t1));
    st = { s: lerp(st.s, to.s, p), fx: lerp(st.fx, to.fx, p), fy: lerp(st.fy, to.fy, p), cx: lerp(st.cx, to.cx, p), cy: lerp(st.cy, to.cy, p) };
  }
  return st;
}

// ---------------------------------------------------------------- cursor
const MOVES = [];
const move = (t0, t1, target) => MOVES.push({ t0, t1, target });
const CURSOR_ON = [];
const cursorOn = (a, b) => CURSOR_ON.push([a, b]);
const CLICKS = []; // { t, x, y } filled in as clicks happen
function cursorAt(t) {
  let from = MOVES.length ? pointOf(MOVES[0].target) : { x: 960, y: 540 };
  for (const m of MOVES) {
    if (t < m.t0) break;
    const to = pointOf(m.target);
    const p = E.inOut(seg(t, m.t0, m.t1));
    // A gentle arc instead of a ruler-straight line.
    const arc = Math.sin(p * Math.PI) * Math.min(60, Math.hypot(to.x - from.x, to.y - from.y) * 0.12);
    from = { x: lerp(from.x, to.x, p), y: lerp(from.y, to.y, p) - arc };
  }
  return from;
}

// ---------------------------------------------------------------- actions on the real UI
const ACTIONS = [];
const at = (t, fn) => ACTIONS.push({ t, fn });
const click = (t, fn) => at(t, () => { const p = cursorAt(t); CLICKS.push({ t, x: p.x, y: p.y }); fn && fn(); });
const ev = (k, el, type, init = {}) => el.dispatchEvent(new (win(k)[init.key ? 'KeyboardEvent' : 'Event'])(type, { bubbles: true, ...init }));
function typeInto(k, getEl, text, t0, cps = 16) {
  [...text].forEach((_, i) => at(t0 + i / cps, () => {
    const el = getEl(doc(k));
    el.value = text.slice(0, i + 1);
    ev(k, el, 'input');
  }));
}
const tgt = (f, q, o = {}) => ({ f, q, ...o });
const rowOf = (company) => (d) => $$('tbody tr', d).find((tr) => tr.querySelector('input[aria-label="Company"]')?.value === company);
const addClass = (k, sel, cls, stagger = 0) => {
  (typeof sel === 'function' ? sel(doc(k)) : $$(sel, doc(k))).forEach((el, i) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.style.animationDelay = `${i * stagger}s`;
    el.classList.add(cls);
  });
};
const J = () => window.__jt;

// ---------------------------------------------------------------- the script
// Scene 3: save a job (Brightwave)
const S = { panelOpen: 22.1, toLumen: 44.2, toDash: 55.7, panelClose: 55.8 };
cursorOn(20.0, 55.5);
move(20.0, 20.01, { x: 1500, y: 980 });
move(20.3, 21.7, tgt(null, '#extBtn'));
click(22.0);
cam(23.0, 24.6, { s: 1.4, fx: 1110, fy: 470, cx: 1010, cy: 520 });
move(24.9, 26.4, tgt('sp', 'button.magic', { ax: 0.4 }));
click(26.8, () => { J().posting = 'brightwave'; $('button.magic', doc('sp')).click(); });
at(27.75, () => addClass('sp', (d) => [...$$('.field input', d).slice(1, 3), $('.field textarea', d), $$('.field input', d)[3]], 'vflash', 0.14));
// A quick check: the cursor's eye-line runs down the filled fields.
move(32.9, 33.6, tgt('sp', (d) => $$('.field input', d)[1], { ax: 0.75 }));
move(33.8, 34.4, tgt('sp', (d) => $$('.field input', d)[2], { ax: 0.75 }));
move(34.6, 35.3, tgt('sp', '.field textarea', { ax: 0.75, ay: 0.4 }));
move(35.5, 36.1, tgt('sp', (d) => $$('.field input', d)[3], { ax: 0.6 }));
cam(36.2, 37.6, { s: 1.4, fx: 1110, fy: 570, cx: 1010, cy: 500 });
move(37.2, 38.6, tgt('sp', 'button.primary', { ax: 0.45 }));
let saveBadgeAt = null;
click(39.0, () => { saveBadgeAt = pointOf(tgt('sp', 'button.primary')); $('button.primary', doc('sp')).click(); });
cam(40.6, 42.0, { s: 0.92, fx: W / 2, fy: H / 2, cx: 960, cy: 610 });

// Scene 4: duplicate warning (Lumen Health)
at(S.toLumen, () => { J().posting = 'lumen'; });
cam(44.8, 46.2, { s: 1.4, fx: 1110, fy: 440, cx: 1010, cy: 560 });
move(44.8, 46.4, tgt('sp', 'button.magic', { ax: 0.4 }));
click(46.8, () => $('button.magic', doc('sp')).click());
at(47.8, () => addClass('sp', '.previous-warning', 'vpulse'));
move(49.0, 50.2, tgt('sp', '.previous-warning li', { ax: 0.55 }));
move(53.2, 54.6, tgt('sp', 'button[aria-label="Open dashboard"]'));
click(54.9, () => { J().onOpenDashboard = () => {}; $('button[aria-label="Open dashboard"]', doc('sp')).click(); });
// The Lumen entry was only a demo of the warning: discard it quietly.
at(55.72, () => { const b = $$('button.neutral', doc('sp')).find((x) => x.textContent.trim() === 'Cancel'); b && b.click(); });
cam(55.4, 57.0, { ...BASE });

// Scene 5: dashboard
cursorOn(57.5, 78.2);
at(57.4, () => { const r = rowOf('Brightwave')(doc('dashA')); r && r.classList.add('vrow'); });
move(57.0, 57.01, { x: 1400, y: 900 });
cam(59.5, 60.7, { s: 1.5, f: tgt('dashA', '.summary'), cx: 960, cy: 430 });
at(60.4, () => addClass('dashA', '.stat', 'vpop', 0.16));
move(60.4, 62.6, tgt('dashA', (d) => $$('.stat', d)[2], { ay: 0.7 }));
cam(63.0, 64.0, { s: 1.22, f: tgt('dashA', '.toolbar'), fdy: 150, cx: 960, cy: 500 });
click(64.0, () => $$('.stat', doc('dashA'))[2].click());
move(65.3, 66.0, tgt('dashA', (d) => $$('.stat', d)[0]));
click(66.2, () => $$('.stat', doc('dashA'))[0].click());
move(66.3, 66.9, tgt('dashA', '.search', { ax: 0.3 }));
click(67.0, () => $('.search', doc('dashA')).focus());
typeInto('dashA', (d) => $('.search', d), 'Senior', 67.15, 9);
at(68.9, () => { const s = $('.search', doc('dashA')); s.value = ''; ev('dashA', s, 'input'); s.blur(); });
cam(68.9, 69.9, { s: 1.4, f: tgt('dashA', (d) => rowOf('Lumen Health')(d)), fdx: 60, cx: 960, cy: 540 });
move(69.2, 70.1, tgt('dashA', (d) => rowOf('Lumen Health')(d)?.querySelector('select'), { ax: 0.4 }));
click(70.3, () => showMenu('Lumen Health'));
move(70.6, 71.1, tgt('dashA', '.vmenu .opt:nth-child(2)', { ax: 0.35 }));
at(70.9, () => { const m = $('.vmenu', doc('dashA')); m && m.classList.add('hl2'); });
click(71.3, () => {
  $('.vmenu', doc('dashA'))?.remove();
  const sel = rowOf('Lumen Health')(doc('dashA')).querySelector('select');
  sel.value = 'Interview';
  ev('dashA', sel, 'change');
});
move(71.6, 72.3, tgt('dashA', (d) => rowOf('Brightwave')(d)?.querySelector('input[aria-label="Note"]'), { ax: 0.25 }));
click(72.4, () => rowOf('Brightwave')(doc('dashA')).querySelector('input[aria-label="Note"]').focus());
typeInto('dashA', (d) => rowOf('Brightwave')(d).querySelector('input[aria-label="Note"]'), 'Recruiter call on Friday', 72.6, 17);
at(74.3, () => ev('dashA', rowOf('Brightwave')(doc('dashA')).querySelector('input[aria-label="Note"]'), 'keydown', { key: 'Enter' }));
cam(74.4, 75.4, { s: 1.4, f: tgt('dashA', (d) => $$('.toolbar button', d)[0]), fdx: -120, fdy: 60, cx: 960, cy: 520 });
move(74.8, 75.9, tgt('dashA', (d) => $$('.toolbar button', d)[0], { ax: 0.45 }));
let csvFrom = null;
click(76.2, () => { csvFrom = pointOf(tgt('dashA', (d) => $$('.toolbar button', d)[0])); });

// Scene 6: storage
cam(78.4, 80.0, { s: 0.5, fx: W / 2, fy: H / 2, cx: 560, cy: 590 });
cam(87.8, 89.2, { ...BASE });

// Scene 7: dark mode, revealed in a circle from the theme switch
cursorOn(89.2, 92.4);
move(89.2, 89.21, { x: 1500, y: 700 });
move(89.4, 90.3, tgt('dashA', '.theme-switch button[aria-label="Dark"]'));
let revealAt = null;
click(90.5, () => {
  // Keep the light dashboard underneath unchanged while the dark one grows over it.
  win('dashA').addEventListener('storage', (e) => e.stopImmediatePropagation(), true);
  F.dashB.style.visibility = 'visible';
  $('.theme-switch button[aria-label="Dark"]', doc('dashB')).click();
  revealAt = 90.5;
});
at(90.7, () => $('#win').classList.add('dark'));

// Fake select menu (native popups don't show up in screenshots).
function showMenu(company) {
  const d = doc('dashA');
  const sel = rowOf(company)(d).querySelector('select');
  const r = sel.getBoundingClientRect();
  const m = d.createElement('div');
  m.className = 'vmenu';
  m.style.left = r.left + scrollX + 'px';
  m.style.top = r.bottom + 4 + 'px';
  m.innerHTML = ['Applied', 'Interview', 'Offer', 'Rejected', 'No answer']
    .map((s) => `<div class="opt${s === sel.value ? ' cur' : ''}">${s === sel.value ? '✓' : ''}<span>${s}</span></div>`).join('');
  d.body.appendChild(m);
}

const FRAME_CSS = `
  @keyframes vflash { 0% { box-shadow: 0 0 0 0 rgba(0,166,251,0); } 22% { box-shadow: 0 0 0 4px rgba(0,166,251,.4); border-color: #00A6FB; background: #F2FAFF; } 100% { box-shadow: 0 0 0 0 rgba(0,166,251,0); } }
  .vflash { animation: vflash 1.5s ease-out both; }
  @keyframes vpulse { 0% { box-shadow: 0 0 0 0 rgba(0,166,251,.5); } 100% { box-shadow: 0 0 0 16px rgba(0,166,251,0); } }
  .vpulse { animation: vpulse 1.1s ease-out 3; }
  @keyframes vpop { 0% { transform: none; } 40% { transform: translateY(-4px) scale(1.06); box-shadow: 0 10px 24px rgba(0,53,84,.16); border-color: #00A6FB; } 100% { transform: none; } }
  .vpop { animation: vpop .7s ease-out both; }
  @keyframes vrow { 0%, 100% { background: transparent; } 18%, 70% { background: #E3F4FF; } }
  tr.vrow td { animation: vrow 2.6s ease-in-out both; }
  .vmenu { position: absolute; z-index: 99; width: 160px; white-space: nowrap; padding: 5px; background: #fff; border-radius: 10px; font-size: 13px; color: #2A2A27;
           box-shadow: 0 12px 32px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06); animation: vmenu .16s ease-out both; transform-origin: top left; }
  @keyframes vmenu { from { opacity: 0; transform: scale(.96) translateY(-4px); } }
  .vmenu .opt { display: grid; grid-template-columns: 18px 1fr; padding: 6px 8px; border-radius: 6px; }
  .vmenu.hl2 .opt:nth-child(2) { background: #00A6FB; color: #fff; }
  html { scrollbar-width: none; }
`;

// ---------------------------------------------------------------- rendering
const fx = $('#fx');
const capEl = $('#caption');
let lastCap = -1;
function render(t) {
  // Background glows drift slowly the whole time.
  css($('#b1'), { width: '1200px', height: '900px', left: `${1300 + Math.sin(t * 0.15) * 160}px`, top: `${-250 + Math.cos(t * 0.12) * 120}px`, background: 'rgba(0,166,251,.32)' });
  css($('#b2'), { width: '1000px', height: '800px', left: `${-250 + Math.cos(t * 0.1) * 160}px`, top: `${700 + Math.sin(t * 0.13) * 120}px`, background: 'rgba(0,166,251,.2)' });
  css($('#b3'), { width: '900px', height: '700px', left: `${700 + Math.sin(t * 0.08 + 2) * 300}px`, top: `${300 + Math.cos(t * 0.09) * 150}px`, background: 'rgba(0,30,49,.55)' });

  // ---- Hook (0 – 9.6)
  const hookOn = t < 10.6;
  hook.style.display = hookOn ? '' : 'none';
  if (hookOn) {
    const gather = E.in(seg(t, 8.9, 10.2));
    MESS.forEach((m, i) => {
      const a = E.back(seg(t, 0.15 + i * 0.16, 0.75 + i * 0.16));
      const dx = Math.sin(t * 0.55 + m.ph) * 16, dy = Math.cos(t * 0.45 + m.ph) * 12;
      const rot = m.r + Math.sin(t * 0.4 + m.ph) * 2;
      const x = lerp(m.x + dx, 900, gather), y = lerp(m.y + dy, 500, gather);
      css(m.el, { opacity: Math.min(1, a) * (1 - gather), transform: `translate(${x}px, ${y}px) rotate(${rot * (1 - gather)}deg) scale(${(0.7 + 0.3 * a) * (1 - 0.8 * gather)})` });
    });
    const words = (ws, t0, gap) => ws.forEach((w, i) => {
      const p = E.out(seg(t, t0 + i * gap, t0 + i * gap + 0.5));
      const out = seg(t, 8.4, 9.0);
      css(w, { opacity: p * (1 - out), transform: `translateY(${(1 - p) * 40}px)`, filter: `blur(${(1 - p) * 8 + out * 10}px)` });
    });
    words(K1, 0.5, 0.17);
    words(K2, 4.1, 0.2);
    // The first line steps back when the second arrives.
    K1.forEach((w) => (w.style.opacity = String(Number(w.style.opacity) * (1 - 0.45 * E.out(seg(t, 4.0, 4.6))))));
  }

  // ---- Intro (9 – 18)
  const intro = $('#intro');
  intro.style.display = t > 8.8 && t < 18.6 ? '' : 'none';
  if (t > 8.8 && t < 18.6) {
    const out = E.inOut(seg(t, 17.1, 18.1));
    const lp = E.back(seg(t, 9.5, 10.6));
    css($('#introLogoWrap'), { opacity: E.out(seg(t, 9.5, 10.1)) * (1 - out), transform: `translateY(${-out * 120}px) scale(${0.82 + 0.18 * lp})`, filter: `blur(${(1 - E.out(seg(t, 9.5, 10.3))) * 14}px)` });
    css($('#introGlow'), { opacity: env(t, 9.3, 18.1, 1, 1) * (0.75 + 0.25 * Math.sin(t * 1.6)) });
    const tg = E.out(seg(t, 11.0, 11.8));
    css($('#introTag'), { opacity: tg * (1 - out), transform: `translateY(${(1 - tg) * 30 - out * 120}px)` });
    $$('#introChips .chip').forEach((c, i) => {
      const p = E.back(seg(t, 13.5 + i * 0.25, 14.1 + i * 0.25));
      css(c, { opacity: clamp(p) * (1 - out), transform: `translateY(${(1 - p) * 30 - out * 120}px) scale(${0.85 + 0.15 * p})` });
    });
  }

  // ---- Browser window
  const camS = cameraAt(t);
  const tx = camS.cx - camS.fx * camS.s, ty = camS.cy - camS.fy * camS.s;
  camNow = { ...camS, tx, ty };
  css($('#cam'), { transform: `translate(${tx}px, ${ty}px) scale(${camS.s})` });
  const wIn = E.out(seg(t, 17.5, 18.9));
  const wOut = E.inOut(seg(t, 93.6, 94.8));
  css($('#winfx'), {
    display: t > 17.4 && t < 95 ? '' : 'none',
    opacity: wIn * (1 - wOut),
    transform: `translateY(${(1 - wIn) * 260}px) scale(${(0.92 + 0.08 * wIn) * (1 - 0.15 * wOut)})`,
    filter: wIn < 1 || wOut > 0 ? `blur(${(1 - wIn) * 10 + wOut * 12}px)` : 'none',
  });
  // Side panel slides open from the right edge, and closes for the dashboard.
  const pw = 390 * E.inOut(seg(t, S.panelOpen, S.panelOpen + 0.8)) * (1 - E.inOut(seg(t, S.panelClose, S.panelClose + 0.6)));
  $('#panel').style.width = pw.toFixed(2) + 'px';
  $('#panel').style.borderLeftWidth = pw > 0.5 ? '1px' : '0';
  // Pages: Brightwave → Lumen Health → dashboard.
  const toL = E.inOut(seg(t, S.toLumen, S.toLumen + 0.5));
  const toD = E.inOut(seg(t, S.toDash, S.toDash + 0.5));
  $('#pgBright').style.opacity = 1 - toL;
  $('#pgLumen').style.opacity = toL * (1 - toD);
  $('#pgDash').style.opacity = toD;
  $('#pgDash').style.visibility = toD > 0 ? 'visible' : 'hidden';
  const p = t < S.toLumen + 0.25 ? POSTINGS.brightwave : POSTINGS.lumen;
  const tab2 = E.out(seg(t, S.toDash - 0.1, S.toDash + 0.4));
  $('#tab1txt').textContent = `${p.title} – ${p.company}`;
  $('#tab1fav').style.background = p.color;
  $('#tab1').classList.toggle('on', tab2 < 0.5);
  $('#tab2').classList.toggle('on', tab2 >= 0.5);
  css($('#tab2'), { width: `${260 * tab2}px`, opacity: tab2, padding: tab2 > 0.05 ? '' : '0' });
  $('#url').innerHTML = tab2 >= 0.5 ? `<span>Job Tracker  ›  Dashboard</span>` : `${LOCK}${p.host}<span>${p.path}</span>`;
  // Dark mode reveal
  if (revealAt !== null) {
    const r = 1700 * E.inOut(seg(t, revealAt, revealAt + 1.6));
    const moon = $('.theme-switch button[aria-label="Dark"]', doc('dashB'));
    const mr = moon ? moon.getBoundingClientRect() : { left: 1100, top: 30, width: 20, height: 20 };
    F.dashB.style.clipPath = `circle(${r}px at ${mr.left + mr.width / 2}px ${mr.top + mr.height / 2}px)`;
  }

  // ---- Storage (78.4 – 88.8)
  const stor = $('#storage');
  const sOn = t > 78.4 && t < 89;
  stor.style.display = sOn ? '' : 'none';
  if (sOn) {
    const out = E.inOut(seg(t, 87.6, 88.4));
    const l = E.out(seg(t, 79.4, 80.2));
    css($('#lblLocal'), { opacity: l * (1 - out), transform: `translateY(${(1 - l) * 24}px)` });
    const o = E.back(seg(t, 82.2, 82.8));
    css($('#orBubble'), { opacity: clamp(o) * (1 - out), transform: `scale(${o})` });
    const g = E.out(seg(t, 82.6, 83.5));
    css($('#gsheet'), { opacity: g * (1 - out), transform: `translateX(${(1 - g) * 160 + out * 160}px)` });
    css($('#lblSheet'), { opacity: E.out(seg(t, 82.8, 83.6)) * (1 - out), transform: `translateY(${(1 - E.out(seg(t, 82.8, 83.6))) * 24}px)` });
    GS_CELLS.forEach((cells, i) => {
      const rp = i === 0 ? 1 : E.out(seg(t, 83.4 + i * 0.32, 83.8 + i * 0.32));
      cells.slice(1).forEach((c) => css(c, { opacity: rp, transform: `translateX(${(1 - rp) * -20}px)` }));
    });
    css($('#storageNote'), { opacity: E.out(seg(t, 85.6, 86.4)) * (1 - out) });
  }

  // ---- Privacy (94.2 – 103)
  const priv = $('#privacy');
  const pOn = t > 94.2 && t < 103.2;
  priv.style.display = pOn ? '' : 'none';
  if (pOn) {
    const out = E.inOut(seg(t, 102.4, 103.1));
    const sh = E.inOut(seg(t, 94.6, 95.8));
    $('#shieldPath').style.strokeDasharray = `${sh} 1`;
    $('#shieldTick').style.strokeDasharray = `${E.out(seg(t, 95.6, 96.2))} 1`;
    css($('#shield'), { opacity: (sh > 0 ? 1 : 0) * (1 - out), transform: `scale(${0.9 + 0.1 * sh})` });
    const ti = E.out(seg(t, 95.2, 95.9));
    css($('#privTitle'), { opacity: ti * (1 - out), transform: `translateY(${(1 - ti) * 30}px)` });
    $$('#privChips .chip').forEach((c, i) => {
      const q = E.back(seg(t, 98.0 + i * 0.55, 98.6 + i * 0.55));
      css(c, { opacity: clamp(q) * (1 - out), transform: `scale(${0.8 + 0.2 * q})` });
    });
    css($('#privNote'), { opacity: E.out(seg(t, 100.6, 101.4)) * (1 - out) });
  }

  // ---- CTA (103 – end)
  const cta = $('#cta');
  cta.style.display = t > 102.9 ? '' : 'none';
  if (t > 102.9) {
    const end = E.inOut(seg(t, DURATION - 0.8, DURATION));
    const lg = E.back(seg(t, 103.2, 104.1));
    css($('#ctaLogo'), { opacity: E.out(seg(t, 103.2, 103.8)) * (1 - end), transform: `scale(${0.85 + 0.15 * lg})`, filter: `blur(${(1 - E.out(seg(t, 103.2, 103.9))) * 12}px)` });
    css($('#ctaGlow'), { opacity: E.out(seg(t, 103, 104)) * (0.75 + 0.25 * Math.sin(t * 1.6)) * (1 - end) });
    const tg = E.out(seg(t, 105.3, 106.0));
    css($('#ctaTag'), { opacity: tg * (1 - end), transform: `translateY(${(1 - tg) * 30}px)` });
    const b = E.back(seg(t, 108.5, 109.2));
    css($('#ctaBtn'), { opacity: clamp(b) * (1 - end), transform: `scale(${0.85 + 0.15 * b})` });
    $('.magic-cta').style.setProperty('--ang', `${(t * 90) % 360}deg`);
    css($('#ctaNote'), { opacity: E.out(seg(t, 109.4, 110.2)) * (1 - end) });
  }

  // ---- Overlays: ripples, badges, CSV file
  let html = '';
  for (const c of CLICKS) {
    const q = seg(t, c.t, c.t + 0.55);
    if (q > 0 && q < 1) html += `<div class="ripple" style="left:${c.x}px;top:${c.y}px;opacity:${1 - q};transform:scale(${0.3 + E.out(q) * 0.9})"></div>`;
  }
  if (saveBadgeAt && t < 41.4) {
    const q = E.back(seg(t, 39.15, 39.6)), o = 1 - E.in(seg(t, 40.7, 41.3));
    html += `<div class="badge" style="left:${saveBadgeAt.x - 400}px;top:${saveBadgeAt.y - 34}px;opacity:${clamp(q) * o};transform:scale(${0.7 + 0.3 * q}) translateY(${(1 - o) * -20}px)"><span class="ok">✓</span>Saved</div>`;
  }
  if (t > 41.0 && t < 44.0) {
    const q = E.back(seg(t, 41.0, 41.6)), o = 1 - E.in(seg(t, 43.3, 43.9));
    html += `<div class="steps" style="left:0;right:0;justify-content:center;top:74px;opacity:${clamp(q) * o};transform:translateY(${(1 - q) * -30}px)">
      <span class="step"><b>1</b>Fill from this page</span><span class="step"><b>2</b>Save</span></div>`;
  }
  if (csvFrom && t < 78.6) {
    const q = E.back(seg(t, 76.3, 76.8)), fly = E.inOut(seg(t, 77.4, 78.3));
    const x = lerp(csvFrom.x - 150, 1500, fly), y = lerp(csvFrom.y + 70, 960, fly);
    html += `<div class="csv" style="left:${x}px;top:${y}px;opacity:${clamp(q) * (1 - fly)};transform:scale(${(0.7 + 0.3 * q) * (1 - 0.4 * fly)})"><span class="doc">CSV</span><div>job-applications.csv<small>Downloaded</small></div></div>`;
  }
  fx.innerHTML = html;

  // ---- Cursor
  const on = Math.max(0, ...CURSOR_ON.map(([a, b]) => env(t, a, b, 0.3, 0.3)));
  const cp = cursorAt(t);
  const press = Math.max(0, ...CLICKS.map((c) => (t >= c.t && t < c.t + 0.18 ? Math.sin(((t - c.t) / 0.18) * Math.PI) : 0)));
  css($('#cursor'), { opacity: on, transform: `translate(${cp.x - 4}px, ${cp.y - 3}px) scale(${1 - 0.18 * press})` });

  // ---- Captions (preview)
  if (SHOW_CAPTIONS) {
    const i = CAPTIONS.findIndex((c) => t >= c.s && t < c.e);
    if (i !== lastCap) { capEl.innerHTML = i >= 0 ? `<div class="cap">${CAPTIONS[i].text}</div>` : ''; lastCap = i; }
  }
}

// ---------------------------------------------------------------- driving
ACTIONS.sort((a, b) => a.t - b.t);
CAM.sort((a, b) => a.t0 - b.t0);
MOVES.sort((a, b) => a.t0 - b.t0);
let nextAction = 0;
function runActions(t) {
  while (nextAction < ACTIONS.length && ACTIONS[nextAction].t <= t) {
    try { ACTIONS[nextAction].fn(); } catch (e) { console.error('action at', ACTIONS[nextAction].t, e); }
    nextAction++;
  }
}
const frameDocs = () => [document, doc('sp'), doc('dashA'), doc('dashB')].filter(Boolean);
const tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
async function pump(n = 3) {
  for (let i = 0; i < n; i++) { window.__timerRunners.forEach((run) => run()); await tick(); }
}
function syncAnimations() {
  const now = window.__vt;
  for (const d of frameDocs()) {
    for (const a of d.getAnimations()) {
      if (a.__st === undefined) { a.__st = now; a.pause(); }
      a.currentTime = Math.max(0, now - a.__st);
    }
  }
}

async function loaded() {
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r)));
  const ready = () => doc('sp')?.querySelector('button.magic') && doc('dashA')?.querySelector('table.apps') && doc('dashB')?.querySelector('table.apps');
  for (let i = 0; i < 400 && !ready(); i++) {
    if (VIRTUAL) { window.__vt = Math.min(0, window.__vt + 50); await pump(2); }
    else await new Promise((r) => setTimeout(r, 25));
  }
  if (!ready()) throw new Error('extension pages did not render');
  for (const k of ['sp', 'dashA', 'dashB']) {
    const st = doc(k).createElement('style');
    st.textContent = FRAME_CSS;
    doc(k).head.appendChild(st);
  }
  if (VIRTUAL) { while (window.__vt < 0) { window.__vt = Math.min(0, window.__vt + 50); await pump(2); } }
  await Promise.all($$('img').map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
}

// Called by render.mjs once per frame.
window.__step = async (t) => {
  window.__vt = t * 1000;
  await pump(2);
  runActions(t);
  await pump(3);
  syncAnimations();
  render(t);
};
window.__duration = DURATION;

function fit() {
  SS = Math.min(innerWidth / 1920, innerHeight / 1080);
  $('#stage').style.transform = `scale(${SS})`;
}

window.__ready = loaded().then(() => {
  if (VIRTUAL) { render(0); return; }
  fit();
  addEventListener('resize', fit);
  const start = performance.now() - (Number(params.get('t')) || 0) * 1000;
  const loop = () => {
    const t = (performance.now() - start) / 1000;
    runActions(t);
    render(t);
    if (t < DURATION) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
