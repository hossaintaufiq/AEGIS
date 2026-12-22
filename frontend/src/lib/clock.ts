/** Fixed demo clock origin. Everything in the dataset is relative to this instant. */
export const DEMO_NOW = "2026-12-22T09:30:00.000Z";
const BASE = Date.parse(DEMO_NOW);

export const minsAgo = (m: number): string => new Date(BASE - m * 60_000).toISOString();
export const minsAfter = (iso: string, m: number): string => new Date(Date.parse(iso) + m * 60_000).toISOString();
export const secsAfter = (iso: string, s: number): string => new Date(Date.parse(iso) + s * 1000).toISOString();
