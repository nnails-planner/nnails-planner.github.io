// Всичко се пази само на телефона на клиентката (localStorage). Снимките са в IndexedDB (photos.js).
import { today } from './dates.js';
import { visitsDefaults } from './visits.js';

const KEY = 'nnp:v1';

export function defaults() {
  return {
    v: 1,
    profile: { name: '', welcomed: false, created: today(), installHintHidden: false },
    cycle: { periods: [], days: {}, settings: { cycleLen: 28, periodLen: 5 } },
    goals: {},
    books: [],
    trips: [],
    lists: [],
    dreams: [],
    visits: visitsDefaults(),
    tarot: {},
    prefs: { holidays: true, fasts: 'day', calTarget: '', moon: true, sun: true, proto: true, tarot: true },
    kitchen: kitchenDefaults(),
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Моята кухня: рецепти, меню, семейство и покупки — всичко лично.
export function kitchenDefaults() {
  return {
    recipes: [],
    plan: [],
    cookDays: {},
    family: [{ id: 'me', name: 'Аз', portion: 1, eats: true, me: true }],
    fast: { show: true, oil: false, fish: false, dairy: false, noWeekly: false },
    shop: { skip: {}, weeks: {} },
  };
}

// Слага липсващите полета, без да пипа записаното.
export function normalize(data) {
  const base = defaults();
  if (!isObj(data)) return base;
  migrateVisits(data);
  for (const k of Object.keys(base)) {
    if (!(k in data)) continue;
    if (Array.isArray(base[k])) base[k] = Array.isArray(data[k]) ? data[k] : base[k];
    else if (isObj(base[k]) && isObj(data[k])) {
      base[k] = { ...base[k], ...data[k] };
    } else base[k] = data[k];
  }
  base.cycle.settings = { ...defaults().cycle.settings, ...(base.cycle.settings || {}) };
  if (!Array.isArray(base.cycle.periods)) base.cycle.periods = [];
  if (!isObj(base.cycle.days)) base.cycle.days = {};
  if (!isObj(base.goals)) base.goals = {};
  const kd = kitchenDefaults();
  const k = (base.kitchen = isObj(base.kitchen) ? { ...kd, ...base.kitchen } : kd);
  if (!Array.isArray(k.recipes)) k.recipes = [];
  if (!Array.isArray(k.plan)) k.plan = [];
  if (!isObj(k.cookDays)) k.cookDays = {};
  if (!Array.isArray(k.family) || !k.family.length) k.family = kd.family;
  if (!k.family.some((m) => m.me)) k.family[0].me = true;
  k.fast = { ...kd.fast, ...(isObj(k.fast) ? k.fast : {}) };
  k.shop = { ...kd.shop, ...(isObj(k.shop) ? k.shop : {}) };
  if (!isObj(k.shop.skip)) k.shop.skip = {};
  if (!isObj(k.shop.weeks)) k.shop.weeks = {};
  const vd = visitsDefaults();
  const v = (base.visits = isObj(base.visits) ? { ...vd, ...base.visits } : vd);
  if (!Array.isArray(v.places) || !v.places.length) v.places = vd.places;
  if (!v.places.some((p) => p.nn)) v.places.unshift(vd.places[0]);
  if (!Array.isArray(v.log)) v.log = [];
  if (!Array.isArray(v.booked)) v.booked = [];
  if (!isObj(v.hidden)) v.hidden = {};
  if (!isObj(base.tarot)) base.tarot = {};
  return base;
}

// До версия 1.0.8 имаше ангажименти и отделно „последен маникюр“.
// Ангажиментите вече ги няма — часовете в N NAILS минават в „Моите часове“.
function migrateVisits(data) {
  if (isObj(data.visits) || (!('events' in data) && !isObj(data.salon))) return;
  const v = visitsDefaults();
  const t = today();
  const uidm = () => 'm' + Math.random().toString(36).slice(2, 9);
  const s = isObj(data.salon) ? data.salon : {};
  if (s.lastVisit) v.log.push({ id: uidm(), placeId: 'nnails', date: s.lastVisit, mood: 0, note: '' });
  for (const e of Array.isArray(data.events) ? data.events : []) {
    if (!e || e.cat !== 'nnails' || typeof e.date !== 'string') continue;
    if (e.date < t) {
      if (!v.log.some((x) => x.date === e.date)) v.log.push({ id: uidm(), placeId: 'nnails', date: e.date, mood: 0, note: e.note || '' });
    } else v.booked.push({ id: uidm(), placeId: 'nnails', date: e.date, time: e.time || '', note: e.note || '' });
  }
  data.visits = v;
  delete data.events;
  delete data.salon;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : defaults();
  } catch (e) {
    console.warn('load failed', e);
    return defaults();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('save failed', e);
    return false;
  }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
