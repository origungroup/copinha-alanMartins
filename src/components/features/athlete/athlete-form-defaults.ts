import { formatCpf } from "@/lib/cpf";
import { formatPhone } from "@/lib/phone";
import type { AthleteDataFormValues } from "@/lib/validation/athlete";
import type { AthleteEditableRecord } from "@/server/services/athlete-service";

/** Converte o cadastro do atleta nos valores iniciais dos formulários (strings dos inputs). */
export function athleteToFormValues(athlete: AthleteEditableRecord): AthleteDataFormValues {
  return {
    fullName: athlete.fullName,
    email: athlete.email,
    phone: formatPhone(athlete.phone),
    city: athlete.city,
    state: athlete.state,
    birthDate: athlete.birthDate.toISOString().slice(0, 10),
    sex: athlete.sex,
    team: athlete.team,
    beltId: athlete.beltId,
    guardianName: athlete.guardianName ?? "",
    guardianCpf: athlete.guardianCpf ? formatCpf(athlete.guardianCpf) : "",
  };
}
