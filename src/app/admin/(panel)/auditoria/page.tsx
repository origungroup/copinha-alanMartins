import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Auditoria" };

export default function AdminAuditoriaPage() {
  return <ComingSoon title="Auditoria" description="Histórico de alterações." phase={7} />;
}
