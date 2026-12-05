// Напомняне в календара на телефона: файл (.ics) или готова връзка към Google Календар.
// Без сървър — всичко се прави в телефона.
import * as D from './dates.js';

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const enc = new TextEncoder();
// Редовете над 75 байта се пренасят, както изисква форматът.
function fold(line) {
  if (enc.encode(line).length <= 74) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 73 : 74)) {
      out.push(cur);
      cur = '';
    }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const ymd = (s) => s.replace(/-/g, '');
const hm = (t) => t.replace(':', '') + '00';
function endOf(date, time, end) {
  if (end && end > time) return `${ymd(date)}T${hm(end)}`;
  const [h, mi] = time.split(':').map(Number);
  const t2 = new Date(2000, 0, 1, h + 1, mi);
  return t2.getDate() === 1 ? `${ymd(date)}T${D.pad(t2.getHours())}${D.pad(t2.getMinutes())}00` : `${ymd(date)}T235900`;
}

// e: { id, date, time, end, title, note, place, alarms }
function vevent(e) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VEVENT', `UID:${e.id}@nnails-planner`, `DTSTAMP:${stamp}`];
  if (e.time) L.push(`DTSTART:${ymd(e.date)}T${hm(e.time)}`, `DTEND:${endOf(e.date, e.time, e.end)}`);
  else L.push(`DTSTART;VALUE=DATE:${ymd(e.date)}`, `DTEND;VALUE=DATE:${ymd(D.addDays(e.date, 1))}`);
  L.push(`SUMMARY:${esc(e.title)}`);
  if (e.note) L.push(`DESCRIPTION:${esc(e.note)}`);
  if (e.place) L.push(`LOCATION:${esc(e.place)}`);
  for (const a of e.alarms || []) L.push('BEGIN:VALARM', `TRIGGER:${a}`, 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM');
  L.push('END:VEVENT');
  return L;
}

export function calendarBlob(events) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//N NAILS//Planner//BG', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events.flatMap(vevent), 'END:VCALENDAR'];
  return new Blob([L.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
}

export function googleLink(e) {
  const p = new URLSearchParams();
  p.set('action', 'TEMPLATE');
  p.set('text', e.title);
  if (e.time) {
    p.set('dates', `${ymd(e.date)}T${hm(e.time)}/${endOf(e.date, e.time, e.end)}`);
    p.set('ctz', 'Europe/Sofia');
  } else p.set('dates', `${ymd(e.date)}/${ymd(D.addDays(e.date, 1))}`);
  if (e.note) p.set('details', e.note);
  if (e.place) p.set('location', e.place);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}
