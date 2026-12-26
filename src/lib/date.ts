const WEEKDAYS_PT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

export function todayLocalISO(): string {
  const d = new Date();
  return toISODateLocal(d);
}

export function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  // Parse as local date (not UTC) to avoid day shift
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateBR(iso: string): string {
  const d = parseISODate(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateBRWithWeekday(iso: string): string {
  const d = parseISODate(iso);
  const wd = WEEKDAYS_PT[d.getDay()];
  return `${formatDateBR(iso)} (${wd})`;
}

export function monthLabelPT(year: number, monthIndex0: number): string {
  const months = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
  ];
  return `${months[monthIndex0]} de ${year}`;
}

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function firstWeekdayOfMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0, 1).getDay(); // 0=Sun
}

export function daysBetweenInclusive(startISO: string, endISO: string): number {
  const a = parseISODate(startISO);
  const b = parseISODate(endISO);
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return diff + 1; // inclusive
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = parseISODate(iso);
  return toISODateLocal(d) === iso;
}

export function isoYear(iso: string): number {
  return Number(iso.slice(0, 4));
}
