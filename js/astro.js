// Луна и Слънце — смята се в телефона, без интернет.
// Формулите са от „Astronomical Algorithms“ на Жан Мийус (гл. 25, 47, 48),
// съкратени до точност от около минута — достатъчно за изгрев, залез, фази и лунни дни.
// Мястото е София; часовете са в местното време на телефона.

export const PLACE = { name: 'София', lat: 42.6977, lon: 23.3219 };

const RAD = Math.PI / 180;
const sin = (d) => Math.sin(d * RAD);
const cos = (d) => Math.cos(d * RAD);
const norm = (d) => ((d % 360) + 360) % 360;
const MIN = 60000;
const DAY = 86400000;

// Юлиански ден от момент (Date) и обратно. ΔT (земно време − световно) ≈ 69 s около 2026 г.
const jdOf = (t) => t / DAY + 2440587.5;
const timeOf = (jd) => (jd - 2440587.5) * DAY;
function deltaT(jd) {
  const y = 2000 + (jd - 2451545) / 365.25;
  const u = y - 2000;
  return y < 2050 ? 62.92 + 0.32217 * u + 0.005589 * u * u : 69 + 0.5 * (y - 2026);
}
const jdeOf = (t) => jdOf(t) + deltaT(jdOf(t)) / 86400;

function nutation(T) {
  const om = 125.04452 - 1934.136261 * T;
  const L = 280.4665 + 36000.7698 * T;
  const Lm = 218.3165 + 481267.8813 * T;
  const dpsi = (-17.2 * sin(om) - 1.32 * sin(2 * L) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * om)) / 3600;
  const deps = (9.2 * cos(om) + 0.57 * cos(2 * L) + 0.1 * cos(2 * Lm) - 0.09 * cos(2 * om)) / 3600;
  const eps0 = 23.43929111 - (46.815 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
  return { dpsi, eps: eps0 + deps };
}

// ── Слънцето ──
export function sunLon(jde) {
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const om = 125.04 - 1934.136 * T;
  return norm(L0 + C - 0.00569 - 0.00478 * sin(om));
}

// ── Луната (главните членове от гл. 47) ──
// [D, M, M', F, Σl, Σr]
const LR = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
];
// [D, M, M', F, Σb]
const B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

export function moonPos(jde) {
  const T = (jde - 2451545) / 36525;
  const Lp = norm(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + (T * T * T) / 538841);
  const D = norm(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + (T * T * T) / 545868);
  const M = norm(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mp = norm(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + (T * T * T) / 69699);
  const F = norm(93.272095 + 483202.0175233 * T - 0.0036539 * T * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.29 * T, A3 = 313.45 + 481266.484 * T;
  let sl = 0, sr = 0, sb = 0;
  for (const [d, m, mp, f, l, r] of LR) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sl += l * e * sin(arg);
    sr += r * e * cos(arg);
  }
  for (const [d, m, mp, f, b] of B) {
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sb += b * e * sin(d * D + m * M + mp * Mp + f * F);
  }
  sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
  sb += -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp);
  const { dpsi } = nutation(T);
  return { lon: norm(Lp + sl / 1e6 + dpsi), lat: sb / 1e6, dist: 385000.56 + sr / 1000 };
}

// ── небесни координати → височина над хоризонта ──
function equatorial(lon, lat, jde) {
  const { eps } = nutation((jde - 2451545) / 36525);
  const ra = Math.atan2(sin(lon) * cos(eps) - Math.tan(lat * RAD) * sin(eps), cos(lon)) / RAD;
  const dec = Math.asin(sin(lat) * cos(eps) + cos(lat) * sin(eps) * sin(lon)) / RAD;
  return { ra: norm(ra), dec };
}
function altitude(ra, dec, t) {
  const jd = jdOf(t);
  const T = (jd - 2451545) / 36525;
  const gmst = norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T);
  const H = gmst + PLACE.lon - ra;
  return Math.asin(sin(PLACE.lat) * sin(dec) + cos(PLACE.lat) * cos(dec) * cos(H)) / RAD;
}
export function sunAlt(t) {
  const jde = jdeOf(t);
  const { ra, dec } = equatorial(sunLon(jde), 0, jde);
  return altitude(ra, dec, t);
}
// Височината на горния ръб на Луната спрямо видимия хоризонт (с паралакса и пречупването).
function moonAltRel(t) {
  const jde = jdeOf(t);
  const m = moonPos(jde);
  const { ra, dec } = equatorial(m.lon, m.lat, jde);
  const par = Math.asin(6378.14 / m.dist) / RAD;
  return altitude(ra, dec, t) - (0.7275 * par - 0.5667);
}
const sunAltRel = (t) => sunAlt(t) + 0.8333;

// Всички пресичания на хоризонта между a и b (стъпка 30 мин, после точно до секунди).
function crossings(f, a, b, step = 30 * MIN) {
  const out = [];
  let t0 = a, v0 = f(a);
  for (let t1 = a + step; t0 < b; t1 += step) {
    const v1 = f(t1);
    if ((v0 < 0) !== (v1 < 0)) {
      let lo = t0, hi = t1, vlo = v0;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2, vm = f(mid);
        if ((vlo < 0) === (vm < 0)) { lo = mid; vlo = vm; } else hi = mid;
      }
      const t = (lo + hi) / 2;
      if (t >= a && t < b) out.push({ t, rise: v0 < 0 });
    }
    t0 = t1; v0 = v1;
  }
  return out;
}

const dayStart = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const nextDayStart = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d + 1).getTime(); };

// ── Слънцето за деня ──
const sunCache = new Map();
export function sunDay(s) {
  if (sunCache.has(s)) return sunCache.get(s);
  const a = dayStart(s), b = nextDayStart(s);
  const cr = crossings(sunAltRel, a, b);
  const rise = cr.find((c) => c.rise)?.t ?? null;
  const set = cr.find((c) => !c.rise)?.t ?? null;
  // най-високо — по средата между изгрева и залеза
  const noon = rise && set ? (rise + set) / 2 : null;
  const r = { rise, set, noon, len: rise && set ? set - rise : 0, maxAlt: noon ? sunAlt(noon) : 0 };
  sunCache.set(s, r);
  return r;
}

// ── фазите ──
const elong = (t) => { const j = jdeOf(t); return norm(moonPos(j).lon - sunLon(j)); };
export function illum(t) {
  const j = jdeOf(t);
  const m = moonPos(j);
  const cosd = cos(m.lat) * cos(m.lon - sunLon(j));
  return (1 - cosd) / 2;
}
// Кога елонгацията стига target (0, 90, 180, 270) около момент t.
function solveElong(target, t) {
  for (let i = 0; i < 8; i++) {
    let d = norm(elong(t) - target);
    if (d > 180) d -= 360;
    t -= (d / 12.19075) * DAY;
    if (Math.abs(d) < 1e-5) break;
  }
  return t;
}
const SYN = 29.530588861 * DAY;
const NM0 = Date.UTC(2000, 0, 6, 18, 14); // известно новолуние
// Новолунието точно преди (или в) момента t.
export function newMoonBefore(t) {
  let k = Math.floor((t - NM0) / SYN);
  let nm = solveElong(0, NM0 + k * SYN);
  if (nm > t) nm = solveElong(0, NM0 + (k - 1) * SYN);
  else {
    const nx = solveElong(0, NM0 + (k + 1) * SYN);
    if (nx <= t) nm = nx;
  }
  return nm;
}
const phaseCache = new Map();
// Главните фази в даден месец: [{ t, kind: 0 новолуние | 1 първа четвърт | 2 пълнолуние | 3 последна четвърт }]
export function phasesIn(key) {
  if (phaseCache.has(key)) return phaseCache.get(key);
  const [y, m] = key.split('-').map(Number);
  const a = new Date(y, m - 1, 1).getTime(), b = new Date(y, m, 1).getTime();
  const out = [];
  let nm = newMoonBefore(a);
  for (let i = 0; i < 3; i++) {
    for (let q = 0; q < 4; q++) {
      const t = q === 0 ? nm : solveElong(q * 90, nm + (q * SYN) / 4);
      if (t >= a && t < b) out.push({ t, kind: q });
    }
    nm = solveElong(0, nm + SYN);
  }
  out.sort((x, z) => x.t - z.t);
  phaseCache.set(key, out);
  return out;
}

// ── лунните дни ──
// Първият лунен ден започва с новолунието, всеки следващ — с поредния изгрев на Луната.
const monthCache = new Map();
function lunarMonth(nm) {
  if (monthCache.has(nm)) return monthCache.get(nm);
  const next = solveElong(0, nm + SYN);
  const rises = crossings(moonAltRel, nm, next).filter((c) => c.rise).map((c) => c.t);
  const starts = [nm, ...rises];
  const days = starts.map((s, i) => ({ n: i + 1, start: s, end: starts[i + 1] ?? next }));
  const r = { nm, next, days };
  monthCache.set(nm, r);
  return r;
}
// Лунните дни, които минават през датата s: [{ n, start, end }] (часовете — Date ms).
export function lunarDaysOn(s) {
  const a = dayStart(s), b = nextDayStart(s);
  let mo = lunarMonth(newMoonBefore(a));
  const list = mo.days.filter((d) => d.end > a && d.start < b);
  if (mo.next < b) list.push(...lunarMonth(mo.next).days.filter((d) => d.end > a && d.start < b));
  return list;
}
// Лунният ден, който води през будната част на деня (7:00–23:00).
export function mainLunarDay(s) {
  const a = dayStart(s) + 7 * 3600000, b = dayStart(s) + 23 * 3600000;
  let best = null, bestLen = -1;
  for (const d of lunarDaysOn(s)) {
    const len = Math.min(d.end, b) - Math.max(d.start, a);
    if (len > bestLen) { best = d; bestLen = len; }
  }
  return best;
}
export function moonDay(s, t) {
  const at = t ?? dayStart(s) + 12 * 3600000;
  const nm = newMoonBefore(at);
  const age = (at - nm) / DAY;
  const k = illum(at);
  const waxing = age < 29.530588861 / 2;
  return { age, illum: k, waxing };
}
export function moonRiseSet(s) {
  const cr = crossings(moonAltRel, dayStart(s), nextDayStart(s));
  return { rise: cr.find((c) => c.rise)?.t ?? null, set: cr.find((c) => !c.rise)?.t ?? null };
}

// ── слънцестоения и равноденствия ──
const seasonCache = new Map();
// [{ t, kind: 0 пролетно равноденствие | 1 лятно слънцестоене | 2 есенно равноденствие | 3 зимно слънцестоене }]
// Гл. 27 на Мийус — точност около минута.
const SEAS0 = [
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
];
const SEAS_T = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
  [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
  [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
  [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
  [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];
export function seasons(y) {
  if (seasonCache.has(y)) return seasonCache.get(y);
  const Y = (y - 2000) / 1000;
  const out = SEAS0.map((c, kind) => {
    const jde0 = c[0] + c[1] * Y + c[2] * Y * Y + c[3] * Y ** 3 + c[4] * Y ** 4;
    const T = (jde0 - 2451545) / 36525;
    const W = 35999.373 * T - 2.47;
    const dl = 1 + 0.0334 * cos(W) + 0.0007 * cos(2 * W);
    const S = SEAS_T.reduce((a, [A, Bb, C]) => a + A * cos(Bb + C * T), 0);
    const jde = jde0 + (0.00001 * S) / dl;
    return { t: timeOf(jde - deltaT(jde) / 86400), kind };
  });
  seasonCache.set(y, out);
  return out;
}

// Часът като „7:42“
export function hm(t) {
  if (t == null) return '—';
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export function dur(ms) {
  const m = Math.round(ms / MIN);
  return `${Math.floor(m / 60)} ч ${m % 60} мин`;
}
export const _test = { jdOf, timeOf, jdeOf, moonAltRel, sunAltRel, solveElong, lunarMonth };
