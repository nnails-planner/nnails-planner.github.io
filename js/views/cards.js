// Страницата „Таро“: картата за деня — голяма, с цялото значение отдолу.
// Картата е същата като в календара: тегли се веднъж на ден.
import * as D from '../dates.js';
import * as A from '../astro.js';
import { DIRS } from '../lunar-days.js';
import { cardById } from '../tarot.js';
import { state, esc } from '../ui.js';
import { icon } from '../icons.js';
import { ORD } from '../proto.js';
import { dirOf, ldDay } from './sky.js';

// картите от последните дни (без днешната), най-новата първа
function pastCards() {
  const t = D.today();
  return Object.keys(state.tarot)
    .filter((d) => d < t)
    .sort()
    .reverse()
    .slice(0, 14)
    .map((d) => ({ d, c: cardById(state.tarot[d]) }))
    .filter((x) => x.c);
}

function pastHtml() {
  const list = pastCards();
  if (!list.length) return '';
  return `<h2 class="section-title">Предишните ти карти</h2>
    <div class="tp-past">${list
      .map(
        ({ d, c }) => `<button class="tp-thumb" data-act="tarot-open" data-date="${d}" aria-label="${esc(c.name)}, ${D.fmtShort(d)}">
          <img src="img/tarot/${c.id}.webp" alt="" width="300" height="519" loading="lazy"><small>${D.dayNum(d)} ${D.MONTHS_SHORT[D.monthIdx(d)]}</small></button>`
      )
      .join('')}</div>`;
}

export function render() {
  const t = D.today();
  const c = cardById(state.tarot[t]);
  const dir = dirOf(t);
  const n = A.mainLunarDay(t).n;
  const moon = `<p class="tc-moon tp-moon"><span class="dir dir-${dir}">${DIRS[dir].label}</span> ${ORD(n)} лунен ден · ${esc(ldDay(n).sym)}</p>`;
  const head = `<header class="hello"><p class="caps">${D.fmtLong(t)} ${D.yearOf(t)}</p><h1>Твоята карта</h1></header>`;
  if (!c) {
    return `<div class="page tarot-page">${head}
      <section class="tp-stage">
        <button class="tarot-back tp-big" data-act="tarot-draw" aria-label="Изтегли картата си"><span>${icon('sparkle')}</span></button>
        <p class="tp-hint">Поеми дъх, помисли за деня си<br>и докосни картата.</p>
        ${moon}
      </section>
      ${pastHtml()}
    </div>`;
  }
  return `<div class="page tarot-page">${head}
    <section class="tp-stage">
      <div class="tarot-face tp-big"><img src="img/tarot/${c.id}.webp" alt="${esc(c.name)}" width="300" height="519"></div>
      <h2 class="tp-name">${esc(c.name)}</h2>
      <p class="tc-keys center">${esc(c.keys)}</p>
      ${moon}
    </section>
    <section class="card tp-text">
      <h4>Значение</h4><p>${esc(c.mean)}</p>
      <h4>Съветът за днес</h4><p class="tc-adv">${esc(c.adv[dir])}</p>
    </section>
    <p class="muted small center">Утре те чака нова карта.</p>
    ${pastHtml()}
  </div>`;
}
