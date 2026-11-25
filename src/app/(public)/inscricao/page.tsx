import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Inscrição em competição" };

export default function InscricaoPage() {
  return <ComingSoon title="Inscrição em competição" description="Competições com inscrições abertas." phase={4} />;
}
