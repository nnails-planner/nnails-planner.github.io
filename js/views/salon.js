// Часове: маникюр в N NAILS, фризьор, зъболекар и всичко друго — кога бях, как беше, кога е следващият.
// Отдолу — салонът N NAILS и нашите проекти.
import * as D from '../dates.js';
import { state, esc, commit, registerActions, toast, isIOS, openSheet, closeSheet, sheetRoot, formData, confirmSheet, deliverFile } from '../ui.js';
import { icon } from '../icons.js';
import { SALON, PROJECTS } from '../config.js';
import { uid } from '../store.js';
import * as V from '../visits.js';
import * as ICS from '../ics.js';

const bookHref = () => SALON.bookingUrl || `tel:${SALON.phone}`;
const bookAttrs = () => (SALON.bookingUrl ? 'target="_blank" rel="noopener"' : '');
const v = () => state.visits;

// За малката карта горе в календара: най-близкият час или мястото, за което е време.
export function visitsMini() {
  const t = D.today();
  const all = v().places.map((p) => ({ p, s: V.placeStatus(v(), p, t) }));
  const booked = all.filter((x) => x.s.next).sort((a, b) => (a.s.next.date + (a.s.next.time || '')).localeCompare(b.s.next.date + (b.s.next.time || '')))[0];
  const due = all.filter((x) => !x.s.next && x.s.due).sort((a, b) => a.s.dueIn - b.s.dueIn)[0];
  if (booked && (!due || due.s.dueIn > 0 || D.diffDays(t, booked.s.next.date) <= 3)) {
    const n = booked.s.next;
    return { main: `${booked.p.ico} ${booked.p.name}`, sub: `${D.fmtShort(n.date)}${n.time ? ', ' + n.time : ''}`, nn: booked.p.nn };
  }
  if (due) return { main: due.s.dueIn <= 0 ? `Време е за ${due.p.name.toLowerCase()}` : `${due.p.ico} ${due.p.name}`, sub: due.s.dueIn <= 0 ? 'Запиши си час' : `около ${D.fmtShort(due.s.due)}`, nn: due.p.nn };
  return { main: 'Моите часове', sub: 'Маникюр, фризьор…', nn: true };
}

function social(links) {
  return `<div class="socials">${links
    .map((l) => `<a class="soc" href="${l.url}" target="_blank" rel="noopener" aria-label="${esc(l.label)}">${icon(l.k)}<span>${esc(l.label)}</span></a>`)
    .join('')}</div>`;
}

const whenText = (b) => `${D.fmtLong(b.date)}${b.time ? `, ${b.time}` : ''}`;

function statusLine(p, s) {
  if (s.next) return `<p class="v-next">${icon('cal')} Записана си: <b>${whenText(s.next)}</b> · ${D.relDays(D.diffDays(D.today(), s.next.date))}</p>`;
  if (!s.last) return `<p class="muted small">Още няма отбелязано посещение. Натисни „Днес бях“ или въведи кога беше последно.</p>`;
  if (s.dueIn <= 0) return `<p class="due-now">${icon('sparkle')} Време е. Последно: ${D.fmtShort(s.last)} (${D.relDays(D.diffDays(D.today(), s.last))}).</p>`;
  return `<p class="muted small">Последно: <b>${D.fmtShort(s.last)}</b>. Следващият е около <b>${D.fmtShort(s.due)}</b> (${D.relDays(s.dueIn)}).</p>`;
}

function historyHtml(p, s) {
  if (!s.log.length) return '';
  return `<details class="v-hist"><summary>Посещения (${s.log.length})</summary>
    ${s.log
      .map(
        (x) => `<div class="v-row"><span class="v-date">${D.fmtFull(x.date)}</span><span class="v-mood">${V.moodIcon(x.mood)}</span>
          <span class="v-note">${x.note ? esc(x.note) : '<i class="muted">без бележка</i>'}</span>
          <button class="icon-btn small" data-act="v-log-edit" data-id="${x.id}" aria-label="Промени">${icon('edit')}</button></div>`
      )
      .join('')}</details>`;
}

function placeCard(p) {
  const s = V.placeStatus(v(), p);
  return `<section class="card v-card ${p.nn ? 'v-nn' : ''}">
    <header class="v-head"><span class="v-ico">${p.ico}</span><div><h3>${esc(p.name)}</h3><small class="muted">${p.who ? esc(p.who) + ' · ' : ''}на ${V.everyText(p)}</small></div>
      <button class="icon-btn small" data-act="v-place-edit" data-id="${p.id}" aria-label="Настрой">${icon('gear')}</button></header>
    ${statusLine(p, s)}
    <div class="btn-row">
      <button class="btn ghost" data-act="v-been" data-id="${p.id}">${icon('check')} Днес бях</button>
      ${s.next ? `<button class="btn ghost" data-act="v-book-edit" data-id="${s.next.id}">${icon('edit')} Часът</button>` : `<button class="btn ghost" data-act="v-book" data-id="${p.id}">${icon('cal')} Записах си час</button>`}
    </div>
    ${s.next ? `<button class="link-btn left" data-act="v-remind" data-id="${s.next.id}">${icon('bell')} Напомни ми в телефона</button>` : s.due ? `<button class="link-btn left" data-act="v-remind-due" data-id="${p.id}">${icon('bell')} Напомни ми кога е време</button>` : ''}
    ${p.nn && !s.next ? `<a class="btn gold wide v-book-nn" href="${bookHref()}" ${bookAttrs()}>${icon('phone')} Запиши час в N NAILS</a>` : ''}
    ${historyHtml(p, s)}
  </section>`;
}

// Часове, които минаха — „Как мина?“
function askCards() {
  return V.pastBooked(v())
    .map((b) => {
      const p = V.placeById(v(), b.placeId);
      if (!p) return '';
      return `<section class="card v-ask"><p class="caps">Как мина?</p>
        <h3>${p.ico} ${esc(p.name)} · ${D.fmtShort(b.date)}${b.time ? ', ' + b.time : ''}</h3>
        <div class="v-moods">${V.MOODS.map(([m, e, l]) => `<button class="mood-btn" data-act="v-ask" data-id="${b.id}" data-m="${m}">${e}<small>${l}</small></button>`).join('')}</div>
        <button class="link-btn" data-act="v-ask-no" data-id="${b.id}">Не отидох — махни го</button>
      </section>`;
    })
    .join('');
}

export function render() {
  const places = v().places;
  return `<div class="page salon">
    <header class="hello"><p class="caps">Грижа за мен</p><h1>Моите часове</h1></header>
    ${askCards()}
    ${places.map(placeCard).join('')}
    <section class="card v-add">
      <h3>${icon('plus')} Добави място</h3>
      <div class="chips">${V.PRESETS.filter((x) => !places.some((p) => p.preset === x.key && x.key !== 'other')).map((x) => `<button class="chip-btn" data-act="v-add" data-k="${x.key}">${x.ico} ${x.name}</button>`).join('')}</div>
    </section>
    <h2 class="section-title">Твоят салон</h2>
    <figure class="salon-hero small">
      <img src="img/salon.webp" alt="Салонът N NAILS" width="820" height="1172">
      <figcaption><h1>N NAILS</h1><span class="caps">Студентски град · София</span></figcaption>
    </figure>
    <div class="btn-row three">
      <a class="btn gold" href="${bookHref()}" ${bookAttrs()}>${icon('cal')} Запиши час</a>
      <a class="btn ghost" href="tel:${SALON.phone}">${icon('phone')} Обади се</a>
      <a class="btn ghost" href="${SALON.mapsUrl}" target="_blank" rel="noopener">${icon('pin')} Как стигам</a>
    </div>
    <section class="card">
      <h3>N NAILS</h3>
      <p class="muted">${esc(SALON.address)}<br>Телефон: <a href="tel:${SALON.phone}">${SALON.phoneDisplay}</a></p>
      ${social(SALON.social)}
    </section>
    <h2 class="section-title">Нашите проекти</h2>
    ${PROJECTS.map(
      (p) => `<section class="card project">
        <div class="project-head"><img src="${p.logo}" alt="${esc(p.name)}" class="project-logo ${p.id}"><h3>${esc(p.name)}</h3></div>
        <p>${esc(p.text)}</p>
        ${social(p.links)}
      </section>`
    ).join('')}
    <p class="signature">С любов от екипа на N NAILS 🤍</p>
  </div>`;
}

// ── листове ──
const moodPick = (cur) =>
  `<div class="v-moods">${V.MOODS.map(([m, e, l]) => `<label class="mood-btn"><input type="radio" name="mood" value="${m}" ${Number(cur) === m ? 'checked' : ''}>${e}<small>${l}</small></label>`).join('')}</div>`;

function logSheet(p, x) {
  openSheet({
    title: `${p.ico} ${p.name}`,
    body: `<div class="form" data-form="vlog">
      <label class="field"><span>Кога бях</span><input type="date" name="date" value="${x ? x.date : D.today()}" max="${D.today()}"></label>
      <div class="field"><span>Доволна ли съм</span>${moodPick(x ? x.mood : 3)}</div>
      <label class="field"><span>Бележка</span><textarea name="note" rows="3" maxlength="600" placeholder="Какво направих, какъв цвят, какво да кажа следващия път…">${x ? esc(x.note) : ''}</textarea></label>
      <div class="btn-row">${x ? `<button class="btn ghost danger-text" data-act="v-log-del" data-id="${x.id}">${icon('trash')} Изтрий</button>` : ''}
      <button class="btn primary" data-act="v-log-save" data-p="${p.id}" data-id="${x ? x.id : ''}">${icon('check')} Запази</button></div>
    </div>`,
  });
}

function bookSheet(p, b) {
  openSheet({
    title: `${p.ico} ${p.name} — записан час`,
    body: `<div class="form" data-form="vbook">
      <div class="row2"><label class="field"><span>Дата</span><input type="date" name="date" value="${b ? b.date : ''}" min="${D.today()}" required></label>
      <label class="field"><span>Час</span><input type="time" name="time" value="${b ? b.time || '' : ''}"></label></div>
      <label class="field"><span>Бележка</span><input name="note" maxlength="200" value="${b ? esc(b.note) : ''}" placeholder="напр. боядисване, преглед…"></label>
      <div class="btn-row">${b ? `<button class="btn ghost danger-text" data-act="v-book-del" data-id="${b.id}">${icon('trash')} Махни часа</button>` : ''}
      <button class="btn primary" data-act="v-book-save" data-p="${p.id}" data-id="${b ? b.id : ''}">${icon('check')} Запази</button></div>
    </div>`,
  });
}

function placeSheet(p) {
  const isNew = !p.id;
  openSheet({
    title: isNew ? 'Ново място' : `${p.ico} ${p.name}`,
    body: `<div class="form" data-form="vplace">
      <div class="row2 v-name"><label class="field v-ico-f"><span>Знак</span><input name="ico" value="${esc(p.ico)}" maxlength="4"></label>
      <label class="field"><span>Какво</span><input name="name" value="${esc(p.name)}" maxlength="40" required></label></div>
      <label class="field"><span>Къде / при кого</span><input name="who" value="${esc(p.who || '')}" maxlength="60" placeholder="напр. Салон „Роза“, д-р Иванова"></label>
      <label class="field"><span>Телефон</span><input name="phone" type="tel" value="${esc(p.phone || '')}" maxlength="30"></label>
      <div class="field"><span>Ходя на всеки</span><div class="row2"><input type="number" name="every" min="1" max="99" inputmode="numeric" value="${p.every}">
        <select name="unit">${Object.entries(V.UNITS).map(([k, [, pl]]) => `<option value="${k}" ${p.unit === k ? 'selected' : ''}>${pl}</option>`).join('')}</select></div></div>
      ${p.phone ? `<a class="btn ghost wide" href="tel:${esc(p.phone)}">${icon('phone')} Обади се</a>` : ''}
      <div class="btn-row">${!isNew && !p.nn ? `<button class="btn ghost danger-text" data-act="v-place-del" data-id="${p.id}">${icon('trash')} Изтрий</button>` : ''}
      <button class="btn primary" data-act="v-place-save" data-id="${p.id || ''}" data-k="${p.preset || ''}">${icon('check')} Запази</button></div>
    </div>`,
  });
}

// ── напомняне в телефона ──
const target = () => state.prefs.calTarget || (isIOS() ? 'ics' : 'google');
async function toPhone(ev, file) {
  if (target() === 'google') {
    window.open(ICS.googleLink(ev), '_blank', 'noopener');
    return;
  }
  await deliverFile(ICS.calendarBlob([ev]), file, { share: false });
  toast(isIOS() ? 'Отвори файла и натисни „Добави“ в календара.' : 'Отвори файла, за да влезе в календара на телефона.');
}

const findIn = (list, id) => list.find((x) => x.id === id);

registerActions({
  'v-been': (el) => {
    const p = V.placeById(v(), el.dataset.id);
    if (p) logSheet(p, null);
  },
  'v-log-edit': (el) => {
    const x = findIn(v().log, el.dataset.id);
    const p = x && V.placeById(v(), x.placeId);
    if (p) logSheet(p, x);
  },
  'v-log-save': (el) => {
    const f = formData(sheetRoot().querySelector('[data-form=vlog]'));
    if (!D.isValid(f.date)) return toast('Избери дата.');
    const data = { date: f.date, mood: Number(f.mood) || 0, note: f.note.trim() };
    const x = el.dataset.id && findIn(v().log, el.dataset.id);
    if (x) Object.assign(x, data);
    else {
      v().log.push({ id: uid(), placeId: el.dataset.p, ...data });
      // ако имаше записан час за същия ден — той вече е минал
      v().booked = v().booked.filter((b) => !(b.placeId === el.dataset.p && b.date <= f.date));
    }
    closeSheet(true);
    commit();
    toast(x ? 'Записано ✓' : 'Записах го ✓');
  },
  'v-log-del': (el) => {
    v().log = v().log.filter((x) => x.id !== el.dataset.id);
    closeSheet(true);
    commit();
  },
  'v-book': (el) => {
    const p = V.placeById(v(), el.dataset.id);
    if (p) bookSheet(p, null);
  },
  'v-book-edit': (el) => {
    const b = findIn(v().booked, el.dataset.id);
    const p = b && V.placeById(v(), b.placeId);
    if (p) bookSheet(p, b);
  },
  'v-book-save': (el) => {
    const f = formData(sheetRoot().querySelector('[data-form=vbook]'));
    if (!D.isValid(f.date)) return toast('Избери дата.');
    const data = { date: f.date, time: f.time || '', note: f.note.trim() };
    let b = el.dataset.id && findIn(v().booked, el.dataset.id);
    if (b) Object.assign(b, data);
    else v().booked.push((b = { id: uid(), placeId: el.dataset.p, ...data }));
    closeSheet(true);
    commit();
    openSheet({
      title: 'Записано ✓',
      cls: 'sheet-small',
      body: `<p class="lead">Ще го виждаш в календара на ${D.fmtShort(b.date)}.</p>
        <div class="btn-col"><button class="btn primary wide" data-act="v-remind" data-id="${b.id}">${icon('bell')} Добави и в календара на телефона</button>
        <button class="btn ghost wide" data-act="sheet-close">Не, благодаря</button></div>`,
    });
  },
  'v-book-del': (el) => {
    v().booked = v().booked.filter((x) => x.id !== el.dataset.id);
    closeSheet(true);
    commit();
  },
  'v-ask': (el) => {
    const b = findIn(v().booked, el.dataset.id);
    if (!b) return;
    v().booked = v().booked.filter((x) => x.id !== b.id);
    const entry = { id: uid(), placeId: b.placeId, date: b.date, mood: Number(el.dataset.m), note: b.note || '' };
    v().log.push(entry);
    commit();
    const p = V.placeById(v(), b.placeId);
    toast('Записах го ✓');
    if (p) logSheet(p, entry);
  },
  'v-ask-no': (el) => {
    v().booked = v().booked.filter((x) => x.id !== el.dataset.id);
    commit();
  },
  'v-remind': async (el) => {
    const b = findIn(v().booked, el.dataset.id);
    const p = b && V.placeById(v(), b.placeId);
    if (!p) return;
    closeSheet(true);
    const ev = {
      id: 'visit-' + b.id,
      date: b.date,
      time: b.time,
      title: `${p.ico} ${p.name}${p.who ? ' — ' + p.who : ''}`,
      note: [b.note, p.nn ? `N NAILS · ${SALON.phoneDisplay}` : p.phone ? `Тел. ${p.phone}` : ''].filter(Boolean).join('\n'),
      place: p.nn ? SALON.address : '',
      alarms: b.time ? ['-P1D', '-PT2H'] : ['PT9H'],
    };
    await toPhone(ev, `chas-${b.date}.ics`);
  },
  'v-remind-due': async (el) => {
    const p = V.placeById(v(), el.dataset.id);
    if (!p) return;
    const s = V.placeStatus(v(), p);
    const date = s.dueIn > 0 ? s.due : D.addDays(D.today(), 1);
    const ev = {
      id: `due-${p.id}-${date}`,
      date,
      time: '10:00',
      end: '10:15',
      title: `Време е за ${p.name.toLowerCase()} ${p.ico}`,
      note: p.nn ? `Обади се на ${SALON.phoneDisplay}${SALON.bookingUrl ? ' или запиши час на ' + SALON.bookingUrl : ''}` : p.phone ? `Тел. ${p.phone}` : '',
      place: p.nn ? SALON.address : '',
      alarms: ['PT0M'],
    };
    await toPhone(ev, `napomnyane-${date}.ics`);
  },
  'v-add': (el) => {
    const x = V.PRESETS.find((p) => p.key === el.dataset.k);
    if (x) placeSheet({ id: '', preset: x.key, name: x.key === 'other' ? '' : x.name, ico: x.ico, every: x.every, unit: x.unit, who: '', phone: '' });
  },
  'v-place-edit': (el) => {
    const p = V.placeById(v(), el.dataset.id);
    if (p) placeSheet(p);
  },
  'v-place-save': (el) => {
    const f = formData(sheetRoot().querySelector('[data-form=vplace]'));
    if (!f.name.trim()) return toast('Напиши какво е — напр. „Фризьор“.');
    const data = { name: f.name.trim(), ico: f.ico.trim() || '📍', who: f.who.trim(), phone: f.phone.trim(), every: Math.max(1, Math.min(99, Number(f.every) || 1)), unit: V.UNITS[f.unit] ? f.unit : 'w' };
    const p = el.dataset.id && V.placeById(v(), el.dataset.id);
    if (p) Object.assign(p, data);
    else v().places.push({ id: uid(), preset: el.dataset.k || '', ...data });
    closeSheet(true);
    commit();
    toast('Записано ✓');
  },
  'v-place-del': (el) => {
    const p = V.placeById(v(), el.dataset.id);
    if (!p) return;
    confirmSheet({
      title: `Да изтрия ли „${esc(p.name)}“?`,
      text: 'Изтриват се и посещенията, и записаните часове за това място.',
      ok: 'Изтрий',
      danger: true,
      onOk: () => {
        v().places = v().places.filter((x) => x.id !== p.id);
        v().log = v().log.filter((x) => x.placeId !== p.id);
        v().booked = v().booked.filter((x) => x.placeId !== p.id);
        commit();
      },
    });
  },
  'v-due-hide': (el) => {
    v().hidden[el.dataset.id] = el.dataset.due;
    commit();
  },
});
