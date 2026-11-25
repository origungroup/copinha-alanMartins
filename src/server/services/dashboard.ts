import "server-only";
import { db } from "@/server/db";

export interface DashboardSummary {
  activeEvents: number;
  totalRegistrations: number;
  confirmedRegistrations: number;
  pendingRegistrations: number;
  totalAthletes: number;
}

/** Números do dashboard. Inscrições canceladas não entram no total. */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [activeEvents, confirmedRegistrations, pendingRegistrations, totalAthletes] = await Promise.all([
    db.event.count({ where: { status: { in: ["PUBLISHED", "REGISTRATION_CLOSED"] } } }),
    db.registration.count({ where: { status: "CONFIRMED" } }),
    db.registration.count({ where: { status: "PENDING_PAYMENT" } }),
    db.athlete.count(),
  ]);

  return {
    activeEvents,
    totalRegistrations: confirmedRegistrations + pendingRegistrations,
    confirmedRegistrations,
    pendingRegistrations,
    totalAthletes,
  };
}
