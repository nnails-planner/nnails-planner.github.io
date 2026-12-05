// Небето в деня: рисуваната Луна, лунните дни, дъгата на Слънцето и Таро картата.
import * as D from '../dates.js';
import * as A from '../astro.js';
import { DAYS, DIRS } from '../lunar-days.js';
import { CARDS, cardById } from '../tarot.js';
import { state, esc, commit, openSheet, registerActions } from '../ui.js';
import { icon } from '../icons.js';
import { ORD } from '../proto.js';

const PH_NAMES = ['Новолуние', 'Първа четвърт', 'Пълнолуние', 'Последна четвърт'];
const ldDay = (n) => DAYS[Math.min(30, Math.max(1, n))];

// ── рисувана Луна ──
export function moonSvg(k, waxing, size = 64) {
  const r = 30, c = 32;
  const rx = Math.abs(1 - 2 * k) * r;
  let lit = '';
  if (k > 0.995) lit = `<circle cx="${c}" cy="${c}" r="${r}" class="m-lit"/>`;
  else if (k > 0.005) {
    const outer = waxing ? 1 : 0;
    const term = k < 0.5 ? (waxing ? 0 : 1) : waxing ? 1 : 0;
    lit = `<path class="m-lit" d="M${c} ${c - r} A${r} ${r} 0 0 ${outer} ${c} ${c + r} A${rx.toFixed(2)} ${r} 0 0 ${term} ${c} ${c - r}Z"/>`;
  }
  return `<svg class="moon-svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" class="m-dark"/>${lit}<circle cx="${c}" cy="${c}" r="${r}" class="m-rim"/></svg>`;
}

// Фазата в месечната мрежа (само четирите главни).
const phaseByDay = new Map();
export function phaseOn(date) {
  const key = D.monthKey(date);
  if (!phaseByDay.has(key)) {
    const m = new Map();
    for (const p of A.phasesIn(key)) m.set(D.iso(new Date(p.t)), p);
    phaseByDay.set(key, m);
  }
  return phaseByDay.get(key).get(date) || null;
}
export function gridMoon(date) {
  const p = phaseOn(date);
  return p ? `<i class="mph k${p.kind}" title="${PH_NAMES[p.kind]}"></i>` : '';
}

export function phaseName(date) {
  const p = phaseOn(date);
  if (p) return PH_NAMES[p.kind];
  const m = A.moonDay(date);
  if (m.waxing) return m.illum < 0.5 ? 'Растящ сърп' : 'Растяща луна';
  return m.illum < 0.5 ? 'Намаляващ сърп' : 'Намаляваща луна';
}

// ── слънцестоене / равноденствие в деня ──
const SEAS = [
  ['Пролетно равноденствие', 'Денят и нощта са равни. Оттук нататък светлината надделява — време за посев, начала и пролетно почистване.'],
  ['Лятно слънцестоене', 'Най-дългият ден в годината. Слънцето е в своя връх — около него е Еньовден, денят на билките и росата.'],
  ['Есенно равноденствие', 'Денят и нощта отново са равни. Започва тъмната половина на годината — време за прибиране на плодовете и благодарност.'],
  ['Зимно слънцестоене', 'Най-дългата нощ в годината. Оттук нататък светлината расте — около него са Игнажден, Коледа и прабългарският Ени.'],
];
export function seasonOn(date) {
  const s = A.seasons(D.yearOf(date)).find((x) => D.iso(new Date(x.t)) === date);
  return s ? { ...s, name: SEAS[s.kind][0], text: SEAS[s.kind][1] } : null;
}
export const gridSun = (date) => (seasonOn(date) ? '<i class="sun-mk" title="слънцестоене / равноденствие"></i>' : '');

// ── картата на Луната за деня ──
function ldItem(d, date, main) {
  const L = ldDay(d.n);
  const from = D.iso(new Date(d.start)) === date ? `от ${A.hm(d.start)}` : '';
  const to = D.iso(new Date(d.end)) === date ? `до ${A.hm(d.end)}` : '';
  return `<button class="ld-item ${main ? 'main' : ''}" data-act="ld-open" data-n="${d.n}">
    <span class="ld-n">${d.n}</span><span class="ld-t"><b>${ORD(d.n)} лунен ден · ${esc(L.sym)}</b>
    <small>${[from, to].filter(Boolean).join(' ') || 'цял ден'} · ${DIRS[L.dir].label}</small></span>${icon('right')}</button>`;
}

export function moonCard(date) {
  const m = A.moonDay(date);
  const p = phaseOn(date);
  const days = A.lunarDaysOn(date);
  const main = A.mainLunarDay(date);
  const L = ldDay(main.n);
  const rs = A.moonRiseSet(date);
  return `<section class="sky-card moon-card">
    <header class="sky-head">${moonSvg(m.illum, m.waxing, 58)}
      <div><p class="caps">Луната</p><h3>${phaseName(date)}${p ? ` в ${A.hm(p.t)}` : ''}</h3>
      <small class="muted">Свети ${Math.round(m.illum * 100)}% · изгрява ${A.hm(rs.rise)} · залязва ${A.hm(rs.set)}</small></div></header>
    <div class="ld-list">${days.map((d) => ldItem(d, date, d === main || (d.n === main.n && d.start === main.start))).join('')}</div>
    <div class="ld-main">
      <p class="ld-theme"><span class="dir dir-${L.dir}">${DIRS[L.dir].label}</span> ${esc(L.title)}</p>
      <p><b>Добре е за:</b> ${esc(L.good)}</p>
      <p><b>По-добре не:</b> ${esc(L.avoid)}</p>
      <p class="ld-practice">${icon('sparkle')} <b>Практика за деня:</b> ${esc(L.practice)}</p>
    </div>
  </section>`;
}

// ── дъгата на Слънцето ──
function sunArc(date) {
  const W = 320, H = 146, y0 = 100;
  const yOf = (alt) => y0 - (alt > 0 ? alt * 1.3 : alt * 0.45);
  const start = D.parse(date).getTime();
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const t = start + i * 15 * 60000;
    pts.push([(i / 96) * W, yOf(A.sunAlt(t))]);
  }
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const s = A.sunDay(date);
  const xOf = (t) => ((t - start) / 86400000) * W;
  let now = '';
  if (date === D.today()) {
    const t = Date.now();
    const alt = A.sunAlt(t);
    now = `<circle cx="${xOf(t).toFixed(1)}" cy="${yOf(alt).toFixed(1)}" r="7" class="${alt > -0.8 ? 'sun-dot' : 'sun-dot down'}"/>`;
  }
  const mark = (t, cls) => (t ? `<line x1="${xOf(t).toFixed(1)}" x2="${xOf(t).toFixed(1)}" y1="${y0 - 6}" y2="${y0 + 6}" class="${cls}"/>` : '');
  return `<svg class="sun-arc" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3D9A4" stop-opacity=".75"/><stop offset="1" stop-color="#F3D9A4" stop-opacity="0"/></linearGradient>
    <clipPath id="above"><rect x="0" y="0" width="${W}" height="${y0}"/></clipPath></defs>
    <rect x="0" y="${y0}" width="${W}" height="${H - y0}" class="night"/>
    <path d="${line}L${W} ${y0}L0 ${y0}Z" fill="url(#skyg)" clip-path="url(#above)"/>
    <path d="${line}" class="sun-path"/>
    <line x1="0" x2="${W}" y1="${y0}" y2="${y0}" class="horizon"/>
    ${mark(s.rise, 'rs-mk')}${mark(s.set, 'rs-mk')}${now}
    <text x="4" y="${H - 6}" class="ax">0:00</text><text x="${W / 2}" y="${H - 6}" class="ax" text-anchor="middle">12:00</text><text x="${W - 4}" y="${H - 6}" class="ax" text-anchor="end">24:00</text>
  </svg>`;
}

export function sunCard(date) {
  const s = A.sunDay(date);
  const y = A.sunDay(D.addDays(date, -1));
  const diff = Math.round((s.len - y.len) / 60000);
  const se = seasonOn(date);
  const yr = A.seasons(D.yearOf(date));
  const next = [...yr, ...A.seasons(D.yearOf(date) + 1)].find((x) => D.iso(new Date(x.t)) > date);
  const nextIn = next ? D.diffDays(date, D.iso(new Date(next.t))) : 0;
  return `<section class="sky-card sun-card">
    <header class="sky-head"><span class="sun-ic">${icon('summer')}</span><div><p class="caps">Слънцето · ${A.PLACE.name}</p>
      <h3>${A.hm(s.rise)} – ${A.hm(s.set)}</h3>
      <small class="muted">Денят е ${A.dur(s.len)} · ${diff === 0 ? 'колкото вчера' : diff > 0 ? `с ${diff} мин по-дълъг от вчера` : `с ${-diff} мин по-къс от вчера`}</small></div></header>
    ${sunArc(date)}
    <div class="sun-row"><span>Изгрев <b>${A.hm(s.rise)}</b></span><span>Най-високо <b>${A.hm(s.noon)}</b></span><span>Залез <b>${A.hm(s.set)}</b></span></div>
    ${se ? `<p class="season-now"><b>${se.name} в ${A.hm(se.t)}</b> — ${se.text}</p>` : next ? `<p class="muted small">${SEAS[next.kind][0]} след ${nextIn} ${nextIn === 1 ? 'ден' : 'дни'} — ${D.fmtShort(D.iso(new Date(next.t)))} в ${A.hm(next.t)}.</p>` : ''}
  </section>`;
}

// ── Таро ──
// Сутрешната карта се тегли веднъж на ден и остава същата.
export function drawCard(date) {
  if (state.tarot[date]) return state.tarot[date];
  const recent = new Set(Object.keys(state.tarot).sort().slice(-14).map((k) => state.tarot[k]));
  const pool = CARDS.filter((c) => !recent.has(c.id));
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const c = pool[arr[0] % pool.length];
  state.tarot[date] = c.id;
  // пазим само последните 400 дни
  const keys = Object.keys(state.tarot).sort();
  while (keys.length > 400) delete state.tarot[keys.shift()];
  return c.id;
}

export function dirOf(date) {
  return ldDay(A.mainLunarDay(date).n).dir;
}

export function todayCard() {
  const t = D.today();
  const id = state.tarot[t];
  const dir = dirOf(t);
  const n = A.mainLunarDay(t).n;
  if (!id) {
    return `<section class="card today-card">
      <button class="tarot-back" data-act="tarot-draw" aria-label="Изтегли картата си"><span>${icon('sparkle')}</span></button>
      <div class="tc-text"><p class="caps">Твоята карта днес</p><h3>Изтегли картата си</h3>
      <p class="muted">Поеми дъх, помисли за деня си и докосни картата.</p>
      <p class="tc-moon"><span class="dir dir-${dir}">${DIRS[dir].label}</span> ${ORD(n)} лунен ден</p></div>
    </section>`;
  }
  const c = cardById(id);
  return `<section class="card today-card drawn">
    <button class="tarot-face" data-act="tarot-open" data-date="${t}" aria-label="${esc(c.name)}"><img src="img/tarot/${c.id}.webp" alt="" width="300" height="519"></button>
    <div class="tc-text"><p class="caps">Твоята карта днес</p><h3>${esc(c.name)}</h3>
      <p class="tc-keys">${esc(c.keys)}</p>
      <p class="tc-moon"><span class="dir dir-${dir}">${DIRS[dir].label}</span> ${ORD(n)} лунен ден · ${esc(ldDay(n).sym)}</p>
      <p class="tc-adv">${esc(c.adv[dir])}</p>
      <button class="link-btn left" data-act="tarot-open" data-date="${t}">Цялото значение ${icon('right')}</button></div>
  </section>`;
}

function tarotSheet(date) {
  const c = cardById(state.tarot[date]);
  if (!c) return;
  const dir = dirOf(date);
  const n = A.mainLunarDay(date).n;
  openSheet({
    title: c.name,
    body: `<div class="tarot-sheet">
      <img src="img/tarot/${c.id}.webp" alt="${esc(c.name)}" class="tarot-big" width="300" height="519">
      <p class="tc-keys center">${esc(c.keys)}</p>
      <h4>Значение</h4><p>${esc(c.mean)}</p>
      <h4>Съветът за ${date === D.today() ? 'днес' : D.fmtShort(date)}</h4>
      <p class="tc-adv">${esc(c.adv[dir])}</p>
      <p class="muted small">${ORD(n)} лунен ден е ден за „${DIRS[dir].label.toLowerCase()}“ — ${DIRS[dir].text} Затова съветът на картата е в същата посока.</p>
    </div>`,
  });
}

function ldSheet(n) {
  const L = ldDay(n);
  openSheet({
    title: `${ORD(n)} лунен ден · ${L.sym}`,
    body: `<div class="ld-sheet">
      <p class="ld-theme"><span class="dir dir-${L.dir}">${DIRS[L.dir].label}</span> ${esc(L.title)}</p>
      <p>${esc(L.about)}</p>
      <h4>Добре е за</h4><p>${esc(L.good)}</p>
      <h4>По-добре не</h4><p>${esc(L.avoid)}</p>
      <h4>Практика за деня</h4><p class="ld-practice">${esc(L.practice)}</p>
      <p class="muted small">Лунният ден започва с изгрева на Луната (за София), а първият — с новолунието. Затова в един календарен ден понякога има два лунни дни. Описанията са по традицията на лунния календар — като вдъхновение, не като правило.</p>
    </div>`,
  });
}

registerActions({
  'tarot-draw': () => {
    drawCard(D.today());
    commit();
    requestAnimationFrame(() => document.querySelector('.today-card .tarot-face')?.classList.add('flip-in'));
  },
  'tarot-open': (el) => tarotSheet(el.dataset.date),
  'ld-open': (el) => ldSheet(Number(el.dataset.n)),
});

export const _cards = CARDS;
