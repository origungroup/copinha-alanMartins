import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Eventos" };

export default function AdminEventosPage() {
  return <ComingSoon title="Eventos" description="Crie e gerencie competições, prazos, valores e edital." phase={3} />;
}
