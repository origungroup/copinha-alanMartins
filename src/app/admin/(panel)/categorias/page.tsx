import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Categorias" };

export default function AdminCategoriasPage() {
  return <ComingSoon title="Categorias" description="Faixas, categorias de idade e faixas de peso." phase={3} />;
}
