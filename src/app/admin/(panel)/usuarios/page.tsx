import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Usuários" };

export default function AdminUsuariosPage() {
  return <ComingSoon title="Usuários" description="Administradores do sistema." phase={7} />;
}
