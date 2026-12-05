// Календарът: Луна и лунни дни, Слънце, пости, празници и имени дни, прабългарски календар,
// Таро карта всяка сутрин и записаните часове. Месец и седмица.
import * as D from '../dates.js';
import { dayMarks } from '../holidays.js';
import * as Fasts from './fasts.js';
import * as Kitchen from './kitchen.js';
import * as Sky from './sky.js';
import * as A from '../astro.js';
import * as P from '../proto.js';
import * as V from '../visits.js';
import { folkFor, FOLK_PARTS } from '../folk.js';
import { cycleModel, dayStatus } from '../cycle-model.js';
import { state, ui, esc, commit, registerActions, saveUi, isStandalone, openSheet } from '../ui.js';
import { icon } from '../icons.js';
import { SALON } from '../config.js';
import { visitsMini } from './salon.js';
import { goalProgress } from './goals.js';

const on = (k) => state.prefs[k] !== false;

function ensureUi() {
  const t = D.today();
  if (!ui.sel) ui.sel = t;
  if (!ui.calMonth) ui.calMonth = D.monthKey(t);
}

function greeting() {
  const h = new Date().getHours();
  const g = h < 11 ? 'Добро утро' : h < 18 ? 'Добър ден' : 'Добър вечер';
  const name = state.profile.name.trim();
  return name ? `${g}, ${esc(name)}` : g;
}

// ── малките карти горе ──
function summary() {
  const t = D.today();
  const out = [];
  const m = cycleModel(state.cycle);
  if (m.hasData) {
    let main, sub;
    if (m.inPeriod) {
      main = `Ден ${m.cycleDay} от цикъла`;
      sub = 'Погрижи се за себе си';
    } else if (m.late) {
      main = `Закъснение ${m.late} ${m.late === 1 ? 'ден' : 'дни'}`;
      sub = `Ден ${m.cycleDay} от цикъла`;
    } else {
      main = m.daysToNext === 0 ? 'Цикълът се очаква днес' : `Цикъл ${D.relDays(m.daysToNext)}`;
      sub = `Ден ${m.cycleDay} от цикъла`;
    }
    out.push(`<button class="mini mini-rose" data-act="go" data-tab="cycle">${icon('drop')}<span><b>${main}</b><small>${sub}</small></span></button>`);
  } else {
    out.push(`<button class="mini mini-rose" data-act="go" data-tab="cycle">${icon('drop')}<span><b>Следи цикъла си</b><small>Отбележи първия ден</small></span></button>`);
  }
  const vm = visitsMini();
  out.push(`<button class="mini mini-gold" data-act="go" data-tab="salon">${icon('sparkle')}<span><b>${esc(vm.main)}</b><small>${esc(vm.sub)}</small></span></button>`);
  const q = D.quarterOf(t);
  const g = goalProgress(D.yearOf(t), q);
  out.push(`<button class="mini mini-leaf" data-act="go" data-tab="goals">${icon('goal')}<span><b>${g.main ? `Q${q}: ${g.pct}%` : `Цел за Q${q}`}</b><small>${g.main ? esc(g.main) : 'Напиши я'}</small></span></button>`);
  const fm = Fasts.mini();
  if (fm) fm.first ? out.unshift(fm.html) : out.push(fm.html);
  return `<div class="minis">${out.join('')}</div>`;
}

function installHint() {
  if (state.profile.installHintHidden || isStandalone()) return '';
  return `<div class="hint card">
    <div class="hint-ic">${icon('addsq')}</div>
    <div><b>Сложи планера на началния екран</b><p>Така се отваря като приложение, работи без интернет и записите ти са на сигурно място.</p>
    <div class="hint-actions"><button class="btn small primary" data-act="install-open">Покажи ми как</button><button class="btn small ghost" data-act="install-hide">По-късно</button></div></div>
  </div>`;
}

// „Време е за …“ — за всяко място без записан час
function dueBanners() {
  return V.dueList(state.visits)
    .slice(0, 2)
    .map(
      ({ p, s }) => `<div class="due card">
    ${p.nn ? '<img src="img/nnails-logo.webp" alt="" class="due-logo">' : `<span class="due-ico">${p.ico}</span>`}
    <div><b>Време е за ${esc(p.name.toLowerCase())}</b><p>Последно беше ${D.relDays(D.diffDays(D.today(), s.last))} — ${D.fmtShort(s.last)}.</p>
    <div class="hint-actions">${p.nn ? `<a class="btn small gold" href="${SALON.bookingUrl || 'tel:' + SALON.phone}" ${SALON.bookingUrl ? 'target="_blank" rel="noopener"' : ''}>${icon('phone')} Запиши час</a>` : `<button class="btn small gold" data-act="v-book" data-id="${p.id}">${icon('cal')} Записах си час</button>`}
    <button class="btn small ghost" data-act="v-due-hide" data-id="${p.id}" data-due="${s.due}">Скрий</button></div></div>
  </div>`
    )
    .join('');
}

// ── клетка от мрежата ──
function cell(date, monthKey, m, opts = {}) {
  const t = D.today();
  const out = D.monthKey(date) !== monthKey;
  const marks = state.prefs.holidays ? dayMarks(date) : null;
  const off = marks && marks.h.some((h) => h.off);
  const st = dayStatus(m, date);
  const cls = ['day', out && 'out', date === t && 'today', date === ui.sel && !opts.noSel && 'sel', st && 'cy-' + st, off && 'off', D.wdIndex(date) > 4 && 'we'].filter(Boolean).join(' ');
  const holi = marks && marks.h.some((h) => !h.comp) ? '<em class="holi"></em>' : '';
  let dots = '';
  if (!opts.noEvents) {
    if (on('moon')) dots += Sky.gridMoon(date);
    if (on('sun')) dots += Sky.gridSun(date);
    if (V.bookedOn(state.visits, date).length) dots += '<i class="vdot"></i>';
  }
  const fast = opts.noEvents ? '' : Fasts.gridMark(date);
  const kmark = opts.noEvents ? '' : Kitchen.gridMark(date);
  return `<button class="${cls}" data-act="${opts.act || 'pick-day'}" data-date="${date}" aria-label="${D.fmtLong(date)}">${holi}${kmark}<span>${D.dayNum(date)}</span><span class="dots">${dots}</span>${fast}</button>`;
}

export function monthGridHtml(monthKey, opts = {}) {
  const m = cycleModel(state.cycle);
  const days = D.monthGrid(monthKey);
  return `<div class="grid-head">${D.WD_SHORT.map((w, i) => `<span class="${i > 4 ? 'we' : ''}">${w}</span>`).join('')}</div>
    <div class="grid">${days.map((d) => cell(d, monthKey, m, opts)).join('')}</div>`;
}

// ── етикетите на деня ──
function dayLine(date, opts = {}) {
  const parts = [];
  const marks = state.prefs.holidays ? dayMarks(date) : null;
  if (marks) {
    marks.h.forEach((h) => parts.push(`<span class="tag ${h.off ? 'tag-gold' : ''}">${esc(h.name)}${h.comp ? ` (вместо ${esc(h.comp)})` : h.off ? ' · почивен ден' : ''}</span>`));
  }
  parts.push(...Fasts.dayTags(date, { withLevel: opts.week }));
  if (opts.week) parts.push(...Kitchen.weekTags(date));
  const m = cycleModel(state.cycle);
  const st = dayStatus(m, date);
  const stText = { period: 'Цикъл', predicted: 'Очакван цикъл', ovulation: 'Овулация (прогноза)', fertile: 'Плодни дни (прогноза)' }[st];
  if (stText) parts.push(`<span class="tag tag-${st}">${stText}</span>`);
  let html = parts.length ? `<div class="tags">${parts.join('')}</div>` : '';
  if (marks && marks.n.length) html += `<p class="nameday">${icon('gift')} Имен ден имат: ${esc(marks.n.join(', '))}</p>`;
  return html;
}

// ── народният календар: подробното описание ──
function folkHtml(date) {
  if (!state.prefs.holidays) return '';
  const marks = dayMarks(date);
  const list = folkFor(marks ? marks.f : []);
  return list
    .map(
      (f, i) => `<details class="folk" ${i === 0 && date === ui.sel ? 'open' : ''}><summary><span class="folk-ic">${icon('book')}</span><span><small class="caps">Народният календар</small><b>${esc(f.t)}</b></span>${icon('down')}</summary>
      ${FOLK_PARTS.filter(([k]) => f[k])
        .map(([k, h]) => `<h4>${h}</h4>${String(f[k]).split('\n').map((p) => `<p>${esc(p)}</p>`).join('')}`)
        .join('')}</details>`
    )
    .join('');
}

function visitsHtml(date) {
  const v = state.visits;
  const rows = [
    ...V.bookedOn(v, date).map((b) => {
      const p = V.placeById(v, b.placeId);
      return p ? `<button class="v-day" data-act="v-book-edit" data-id="${b.id}"><span class="v-ico">${p.ico}</span><span><b>${esc(p.name)}${b.time ? ` · ${b.time}` : ''}</b><small>${esc([p.who, b.note].filter(Boolean).join(' · ') || 'записан час')}</small></span>${icon('right')}</button>` : '';
    }),
    ...V.loggedOn(v, date).map((x) => {
      const p = V.placeById(v, x.placeId);
      return p ? `<button class="v-day been" data-act="v-log-edit" data-id="${x.id}"><span class="v-ico">${p.ico}</span><span><b>${esc(p.name)} ${V.moodIcon(x.mood)}</b><small>${x.note ? esc(x.note) : 'бях'}</small></span>${icon('right')}</button>` : '';
    }),
  ].filter(Boolean);
  return rows.length ? `<div class="v-days">${rows.join('')}</div>` : '';
}

function dayPanel(date) {
  const t = D.today();
  return `<section class="card day-panel">
    <header class="panel-head"><div><p class="caps">${D.cap(D.relDays(D.diffDays(t, date)))}</p><h3>${D.fmtLong(date)} ${D.yearOf(date)}</h3>
      ${on('proto') ? `<button class="proto-line" data-act="proto-open" data-date="${date}">${esc(P.protoLine(date))}</button>` : ''}</div></header>
    ${dayLine(date)}
    ${visitsHtml(date)}
    ${folkHtml(date)}
    ${date !== t && state.tarot[date] && on('tarot') ? pastCard(date) : ''}
    ${on('moon') ? Sky.moonCard(date) : ''}
    ${on('sun') ? Sky.sunCard(date) : ''}
    ${Fasts.card(date)}
    ${Kitchen.dayBlock(date)}
  </section>`;
}

function pastCard(date) {
  const id = state.tarot[date];
  const c = Sky._cards.find((x) => x.id === id);
  if (!c) return '';
  return `<button class="v-day" data-act="tarot-open" data-date="${date}"><span class="v-ico">🃏</span><span><b>Картата ти: ${esc(c.name)}</b><small>${esc(c.keys)}</small></span>${icon('right')}</button>`;
}

function weekView() {
  const start = D.startOfWeek(ui.sel);
  const end = D.addDays(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => D.addDays(start, i));
  const t = D.today();
  return `<div class="cal-nav"><button class="icon-btn" data-act="week-shift" data-n="-1" aria-label="Предишна седмица">${icon('left')}</button>
      <h2>${D.fmtRange(start, end)}</h2>
      <button class="icon-btn" data-act="week-shift" data-n="1" aria-label="Следваща седмица">${icon('right')}</button></div>
    <div class="week">${days
      .map((d) => {
        const mo = A.moonDay(d);
        const ld = A.mainLunarDay(d);
        const s = A.sunDay(d);
        return `<section class="wk-day ${d === t ? 'today' : ''}">
          <header><button class="wk-date" data-act="pick-day-month" data-date="${d}"><b>${D.dayNum(d)}</b><span>${D.WD[D.wdIndex(d)]}</span></button>
          <span class="wk-sky">${on('moon') ? `${Sky.moonSvg(mo.illum, mo.waxing, 22)}<small>${P.ORD(ld.n)} лунен ден</small>` : ''}${on('sun') ? `<small>☀ ${A.hm(s.rise)}–${A.hm(s.set)}</small>` : ''}</span></header>
          ${dayLine(d, { week: true })}
          ${visitsHtml(d)}
        </section>`;
      })
      .join('')}</div>`;
}

export function render() {
  ensureUi();
  const t = D.today();
  const mode = ui.calMode === 'week' ? 'week' : 'month';
  return `<div class="page cal-page">
    <header class="hello">
      <p class="caps">${D.fmtLong(t)} ${D.yearOf(t)}</p>
      <h1>${greeting()}</h1>
    </header>
    ${summary()}
    ${installHint()}
    ${dueBanners()}
    ${on('tarot') ? Sky.todayCard() : ''}
    <div class="seg" role="tablist">
      <button class="${mode === 'month' ? 'on' : ''}" data-act="cal-mode" data-mode="month">Месец</button>
      <button class="${mode === 'week' ? 'on' : ''}" data-act="cal-mode" data-mode="week">Седмица</button>
    </div>
    ${
      mode === 'month'
        ? `<section class="card month">
        <div class="cal-nav"><button class="icon-btn" data-act="month-shift" data-n="-1" aria-label="Предишен месец">${icon('left')}</button>
          <h2>${D.monthTitle(ui.calMonth)}</h2>
          <button class="icon-btn" data-act="month-shift" data-n="1" aria-label="Следващ месец">${icon('right')}</button></div>
        ${monthGridHtml(ui.calMonth)}
        <div class="legend">${on('moon') ? '<span><i class="mph k0"></i>новолуние</span><span><i class="mph k2"></i>пълнолуние</span>' : ''}<span><i class="lg-holi"></i>празник</span><span><i class="lg-off"></i>почивен</span><span><i class="vdot"></i>час</span><span><i class="lg-period"></i>цикъл</span>${Fasts.legend(ui.calMonth)}${Kitchen.monthHasKitchen(ui.calMonth) ? '<span><i class="lg-k"></i>готвя</span>' : ''}</div>
        ${ui.calMonth !== D.monthKey(t) || ui.sel !== t ? `<button class="link-btn" data-act="go-today">Към днес</button>` : ''}
      </section>
      ${dayPanel(ui.sel)}`
        : weekView()
    }
  </div>`;
}

registerActions({
  'cal-mode': (el) => {
    ui.calMode = el.dataset.mode;
    saveUi();
    commit();
  },
  'month-shift': (el) => {
    ui.calMonth = D.addMonths(ui.calMonth, Number(el.dataset.n));
    commit();
  },
  'week-shift': (el) => {
    ui.sel = D.addDays(ui.sel, 7 * Number(el.dataset.n));
    ui.calMonth = D.monthKey(ui.sel);
    commit();
  },
  'go-today': () => {
    ui.sel = D.today();
    ui.calMonth = D.monthKey(ui.sel);
    commit();
  },
  'pick-day': (el) => {
    const d = el.dataset.date;
    ui.sel = d;
    if (D.monthKey(d) !== ui.calMonth) ui.calMonth = D.monthKey(d);
    commit();
    requestAnimationFrame(() => document.querySelector('.day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  },
  'pick-day-month': (el) => {
    ui.sel = el.dataset.date;
    ui.calMonth = D.monthKey(ui.sel);
    ui.calMode = 'month';
    saveUi();
    commit();
  },
  'proto-open': (el) => {
    openSheet({ title: 'Прабългарският календар', body: `<div class="ld-sheet"><p class="ld-theme">${esc(P.protoLine(el.dataset.date))}</p>${P.protoAbout(el.dataset.date)}</div>` });
  },
  'install-hide': () => {
    state.profile.installHintHidden = true;
    commit();
  },
});
