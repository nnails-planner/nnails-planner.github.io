// Моите часове: маникюр, фризьор, зъболекар… Кога бях, как беше, кога е следващият.
import * as D from './dates.js';

export const UNITS = { d: ['ден', 'дни'], w: ['седмица', 'седмици'], m: ['месец', 'месеца'] };

// Готови места — с обичайното време между посещенията.
export const PRESETS = [
  { key: 'hair', name: 'Фризьор', ico: '✂️', every: 10, unit: 'w' },
  { key: 'pedi', name: 'Педикюр', ico: '🦶', every: 4, unit: 'w' },
  { key: 'cosm', name: 'Козметик', ico: '🧖‍♀️', every: 4, unit: 'w' },
  { key: 'brows', name: 'Вежди и мигли', ico: '👁️', every: 4, unit: 'w' },
  { key: 'massage', name: 'Масаж', ico: '💆‍♀️', every: 2, unit: 'w' },
  { key: 'dent', name: 'Зъболекар', ico: '🦷', every: 6, unit: 'm' },
  { key: 'gyn', name: 'Гинеколог', ico: '🌸', every: 12, unit: 'm' },
  { key: 'doc', name: 'Личен лекар', ico: '🩺', every: 12, unit: 'm' },
  { key: 'eyes', name: 'Очен лекар', ico: '👓', every: 12, unit: 'm' },
  { key: 'other', name: 'Друго', ico: '📍', every: 1, unit: 'm' },
];

export const MOODS = [
  [3, '😊', 'Доволна'],
  [2, '😐', 'Горе-долу'],
  [1, '😞', 'Недоволна'],
];
export const moodIcon = (m) => (MOODS.find((x) => x[0] === m) || [])[1] || '';

export function visitsDefaults() {
  return {
    places: [{ id: 'nnails', name: 'Маникюр', ico: '💅', who: 'N NAILS', every: 20, unit: 'd', nn: true }],
    log: [],
    booked: [],
    hidden: {},
  };
}

export const everyText = (p) => `${p.every} ${UNITS[p.unit][Number(p.every) === 1 ? 0 : 1]}`;

export function addInterval(date, p) {
  const n = Math.max(1, Number(p.every) || 1);
  if (p.unit === 'm') {
    const [y, m, d] = date.split('-').map(Number);
    const last = new Date(y, m - 1 + n + 1, 0).getDate();
    return D.iso(new Date(y, m - 1 + n, Math.min(d, last)));
  }
  return D.addDays(date, p.unit === 'w' ? n * 7 : n);
}

// Всичко за едно място към днес.
export function placeStatus(v, p, t = D.today()) {
  const log = v.log.filter((x) => x.placeId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const past = log.filter((x) => x.date <= t);
  const last = past[0]?.date || '';
  const booked = v.booked.filter((x) => x.placeId === p.id).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const next = booked.find((x) => x.date >= t) || null;
  const due = last ? addInterval(last, p) : '';
  return { log, last, next, due, dueIn: due ? D.diffDays(t, due) : null };
}

// Записаните часове, чиято дата мина, без да е отбелязано „бях“ — питаме „Как мина?“.
export const pastBooked = (v, t = D.today()) => v.booked.filter((x) => x.date < t).sort((a, b) => a.date.localeCompare(b.date));

export const bookedOn = (v, date) => v.booked.filter((x) => x.date === date).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
export const loggedOn = (v, date) => v.log.filter((x) => x.date === date);
export const placeById = (v, id) => v.places.find((p) => p.id === id);

// Места, за които е време (и няма записан час).
export function dueList(v, t = D.today()) {
  return v.places
    .map((p) => ({ p, s: placeStatus(v, p, t) }))
    .filter(({ p, s }) => !s.next && s.due && s.dueIn <= 0 && v.hidden[p.id] !== s.due);
}
