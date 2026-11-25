import { maskCpf } from "@/lib/cpf";
import { formatDateOnly } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import type { AthleteProfile } from "@/server/repositories/athlete-repository";

const SEX_LABEL = { MASCULINO: "Masculino", FEMININO: "Feminino" } as const;

/** Dados do cadastro que só a organização pode alterar. */
export function AthleteReadonlyData({ athlete }: { athlete: AthleteProfile }) {
  const items = [
    { label: "CPF", value: maskCpf(athlete.cpf) },
    { label: "Data de nascimento", value: formatDateOnly(athlete.birthDate) },
    { label: "Sexo", value: SEX_LABEL[athlete.sex] },
    { label: "E-mail", value: athlete.email },
    { label: "Telefone", value: formatPhone(athlete.phone) },
    { label: "Cidade / UF", value: `${athlete.city} / ${athlete.state}` },
    { label: "Academia / equipe", value: athlete.team },
  ];

  return (
    <div className="space-y-3">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="truncate text-sm font-medium" title={item.value}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        Para alterar estes dados, entre em contato com a organização do evento.
      </p>
    </div>
  );
}
