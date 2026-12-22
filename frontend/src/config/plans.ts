import type { Plan } from "@/domain/schemas";

export const PLANS: Plan[] = [
  { id: "trial", name: "Trial", priceMonthly: 0, eventsPerMonth: 1_000_000, users: 5, integrations: 3, retentionDays: 14 },
  { id: "growth", name: "Growth", priceMonthly: 2400, eventsPerMonth: 50_000_000, users: 25, integrations: 12, retentionDays: 90 },
  { id: "enterprise", name: "Enterprise", priceMonthly: 9800, eventsPerMonth: 500_000_000, users: 250, integrations: 50, retentionDays: 365 },
];
