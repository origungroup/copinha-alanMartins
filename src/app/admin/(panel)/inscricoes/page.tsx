import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Inscrições" };

export default function AdminInscricoesPage() {
  return <ComingSoon title="Inscrições" description="Gerencie inscrições, pagamentos e exportações." phase={6} />;
}
