import { Badge } from "@/components/ui/badge";

type RegistrationStatusValue = "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";

const STATUS: Record<RegistrationStatusValue, { label: string; variant: "success" | "warning" | "destructive" }> = {
  CONFIRMED: { label: "Confirmado", variant: "success" },
  PENDING_PAYMENT: { label: "Pendente", variant: "warning" },
  CANCELLED: { label: "Cancelado", variant: "destructive" },
};

export function RegistrationStatusBadge({ status }: { status: RegistrationStatusValue }) {
  const { label, variant } = STATUS[status];
  return <Badge variant={variant}>{label}</Badge>;
}
