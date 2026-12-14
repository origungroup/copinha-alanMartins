import { Badge } from "@/components/ui/badge";
import { EVENT_STATUS_LABEL } from "@/server/services/event-admin-service";
import type { EventStatusValue } from "@/server/services/registration-service";

const VARIANT: Record<EventStatusValue, "secondary" | "success" | "warning" | "outline" | "destructive"> = {
  DRAFT: "secondary",
  PUBLISHED: "success",
  REGISTRATION_CLOSED: "warning",
  FINISHED: "outline",
  INACTIVE: "destructive",
};

export function EventStatusBadge({ status }: { status: EventStatusValue }) {
  return <Badge variant={VARIANT[status]}>{EVENT_STATUS_LABEL[status]}</Badge>;
}
