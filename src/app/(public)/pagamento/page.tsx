import type { Metadata } from "next";
import { ComingSoon } from "@/components/features/common/coming-soon";

export const metadata: Metadata = { title: "Pagamento" };

export default function PagamentoPage() {
  return <ComingSoon title="Pagamento" description="Consulte o status do pagamento das suas inscrições." phase={6} />;
}
