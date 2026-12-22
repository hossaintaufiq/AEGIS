import { DEMO_NOW } from "./clock";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** Fixed UTC formatting so output is identical on server, client and in tests. */
export const fmtDate = (iso: string) => { const d = new Date(iso); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const fmtTime = (iso: string) => { const d = new Date(iso); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const fmtDateTime = (iso: string) => `${fmtDate(iso)}, ${fmtTime(iso)} UTC`;
export const fmtClock = (secs: number) => `${p2(Math.floor(secs / 60))}:${p2(secs % 60)}`;

export function fmtAgo(iso: string, now: string = DEMO_NOW): string {
  const m = Math.round((Date.parse(now) - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}
