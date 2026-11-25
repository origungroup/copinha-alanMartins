import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Checagem de atletas" };

export default function ChecagemPage() {
  return <ComingSoon title="Checagem de atletas" description="Inscritos agrupados por faixa, categoria de idade e peso." phase={5} />;
}
