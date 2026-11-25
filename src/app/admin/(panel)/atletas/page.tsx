import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Atletas" };

export default function AdminAtletasPage() {
  return <ComingSoon title="Atletas" description="Busca e edição de atletas." phase={3} />;
}
