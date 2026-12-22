// The Fatemi (Dawoodi Bohra) calendar is a fixed, tabular calendar: every year is worked out
// by arithmetic, so no moon sighting is needed. Odd months have 30 days, even months 29, and
// in leap years Zilhaj gets a 30th day.
//
// Leap years in each 30-year cycle (Tayyibi / Bohra scheme): 2, 5, 8, 10, 13, 16, 19, 21, 24, 27, 29.
// Day 1 of Moharram, year 1 is Friday 16 July 622 (JDN 1948440).

export const FATEMI_MONTHS = [
  "Moharram",
  "Safar",
  "Rabi-ul-Awwal",
  "Rabi-ul-Akhar",
  "Jamadil Awwal",
  "Jamadil Akhar",
  "Rajab",
  "Shaban",
  "Ramadan",
  "Shawwal",
  "Zilqada",
  "Zilhaj",
];

/**
 * If the printed Bohra calendar ever differs from this one by a day, change this number
 * (+1 moves every Hijri date a day later, -1 a day earlier).
 */
export const HIJRI_OFFSET_DAYS = 1;

const LEAP = new Set([2, 5, 8, 10, 13, 16, 19, 21, 24, 27, 29]);
const EPOCH_JDN = 1948440;

export type FatemiDate = { y: number; m: number; d: number };

const isLeap = (y: number) => LEAP.has(((y - 1) % 30) + 1);

function leapsBefore(y: number) {
  const n = y - 1;
  let c = Math.floor(n / 30) * 11;
  const r = n % 30;
  for (const l of LEAP) if (l <= r) c++;
  return c;
}

const yearStart = (y: number) => EPOCH_JDN + 354 * (y - 1) + leapsBefore(y);
const monthOffset = (m: number) => 30 * Math.ceil((m - 1) / 2) + 29 * Math.floor((m - 1) / 2);

export function monthLength(y: number, m: number) {
  return m % 2 === 1 ? 30 : m === 12 && isLeap(y) ? 30 : 29;
}

function gregToJdn(iso: string) {
  const [Y, M, D] = iso.split("-").map(Number);
  const a = Math.floor((14 - M) / 12);
  const y = Y + 4800 - a;
  const m = M + 12 * a - 3;
  return (
    D +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function jdnToGreg(j: number) {
  const a = j + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function toFatemi(iso: string): FatemiDate {
  const j = gregToJdn(iso) + HIJRI_OFFSET_DAYS;
  let y = Math.floor(((j - EPOCH_JDN) * 30) / 10631) + 1;
  while (yearStart(y) > j) y--;
  while (yearStart(y + 1) <= j) y++;
  const doy = j - yearStart(y);
  let m = 1;
  while (m < 12 && doy >= monthOffset(m + 1)) m++;
  return { y, m, d: doy - monthOffset(m) + 1 };
}

/** The English (Gregorian) date for a Fatemi date. */
export function fromFatemi(y: number, m: number, d: number): string {
  return jdnToGreg(yearStart(y) + monthOffset(m) + d - 1 - HIJRI_OFFSET_DAYS);
}

export function fatemiLabel(iso: string): string {
  const f = toFatemi(iso);
  return `${f.d} ${FATEMI_MONTHS[f.m - 1]} ${f.y}`;
}

/** Month name(s) and year for a run of English dates, e.g. "Jamadil Awwal - Jamadil Akhar 1448". */
export function fatemiSpan(first: string, last: string): string {
  const a = toFatemi(first);
  const b = toFatemi(last);
  const A = FATEMI_MONTHS[a.m - 1];
  const B = FATEMI_MONTHS[b.m - 1];
  if (a.y === b.y && a.m === b.m) return `${A} ${a.y}`;
  if (a.y === b.y) return `${A} - ${B} ${a.y}`;
  return `${A} ${a.y} - ${B} ${b.y}`;
}

export type Festival = {
  name: string;
  fromM: number;
  fromD: number;
  toM: number;
  toD: number;
};

/** Suggested festival dates. The owner can edit any of them when adding a rate. */
export const FESTIVALS: Festival[] = [
  { name: "Ashara Mubaraka", fromM: 1, fromD: 1, toM: 1, toD: 10 },
  { name: "Eid-e-Milade Nabi", fromM: 3, fromD: 12, toM: 3, toD: 12 },
  { name: "Nisf Shaban", fromM: 8, fromD: 15, toM: 8, toD: 15 },
  { name: "Shehrullah (Ramadan)", fromM: 9, fromD: 1, toM: 9, toD: 30 },
  { name: "Eid ul Fitr", fromM: 10, fromD: 1, toM: 10, toD: 3 },
  { name: "Eid ul Adha", fromM: 12, fromD: 10, toM: 12, toD: 12 },
  { name: "Eid-e-Ghadeer", fromM: 12, fromD: 18, toM: 12, toD: 18 },
];

export function inHijriRange(
  iso: string,
  fromM: number,
  fromD: number,
  toM: number,
  toD: number,
): boolean {
  const f = toFatemi(iso);
  const key = f.m * 100 + f.d;
  const from = fromM * 100 + fromD;
  const to = toM * 100 + toD;
  return from <= to ? key >= from && key <= to : key >= from || key <= to;
}

export function festivalOn(iso: string): string | null {
  for (const f of FESTIVALS) {
    if (inHijriRange(iso, f.fromM, f.fromD, f.toM, f.toD)) return f.name;
  }
  return null;
}
