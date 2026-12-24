export interface Entry { at: string; topic: string; overall: number }
const KEY = 'interactup.practice.v1';
export function readLog(): Entry[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function addEntry(e: Entry): Entry[] {
  const all = [...readLog(), e].slice(-60);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode: the score still shows, it just is not kept */ }
  return all;
}
const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
/** Days in a row, counting back from today (or yesterday, if you have not spoken yet today). */
export function streak(log: Entry[], now = new Date()): number {
  const days = new Set(log.map((e) => day(new Date(e.at)))), d = new Date(now); let n = 0;
  if (!days.has(day(d))) d.setDate(d.getDate() - 1);
  while (days.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
