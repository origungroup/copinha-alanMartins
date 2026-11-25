import { ChevronDownIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CheckinEntry, CheckinGroup } from "@/server/services/checkin-service";

/** Status na checagem: pago → "CONFIRMADO"; pendente → nada (requisito do cliente). */
function StatusCell({ status }: { status: CheckinEntry["status"] }) {
  return status === "CONFIRMED" ? <Badge variant="success">CONFIRMADO</Badge> : null;
}

function groupTitle(group: CheckinGroup): string {
  const parts = [`Faixa ${group.beltName}`, group.ageCategoryName];
  const title = parts.join(" – ");
  return group.weightClassName ? `${title} · ${group.weightClassName}` : `${title} · Absoluto`;
}

export function CheckinGroups({ groups }: { groups: readonly CheckinGroup[] }) {
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <CheckinGroupBlock key={group.key} group={group} />
      ))}
    </div>
  );
}

function CheckinGroupBlock({ group }: { group: CheckinGroup }) {
  const count = group.entries.length;
  return (
    <details open className="group/checkin overflow-hidden rounded-lg border">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 bg-muted px-4 py-3 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm font-semibold tracking-wide uppercase">{groupTitle(group)}</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              {count} {count === 1 ? "atleta" : "atletas"}
            </span>
            {group.fightArea ? <span>· Área {group.fightArea}</span> : null}
            {group.single ? <Badge variant="outline">Sem adversário</Badge> : null}
          </div>
        </div>
        <ChevronDownIcon
          className="mt-0.5 size-4 shrink-0 transition-transform group-open/checkin:rotate-180"
          aria-hidden="true"
        />
      </summary>

      {/* Desktop/tablet: tabela */}
      <table className="hidden w-full text-sm md:table">
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-14 px-4 py-2 font-medium">
              Qtd
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Nome do atleta
            </th>
            <th scope="col" className="w-24 px-4 py-2 font-medium">
              Número
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Academia
            </th>
            <th scope="col" className="w-16 px-4 py-2 text-center font-medium">
              Abs
            </th>
            <th scope="col" className="w-36 px-4 py-2 font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {group.entries.map((entry, index) => (
            <tr key={entry.registrationNumber} className="border-b last:border-0">
              <td className="px-4 py-2 tabular-nums text-muted-foreground">{index + 1}</td>
              <td className="px-4 py-2 font-medium">{entry.athleteName}</td>
              <td className="px-4 py-2 tabular-nums">{entry.registrationNumber}</td>
              <td className="px-4 py-2">{entry.team}</td>
              <td className="px-4 py-2 text-center">{entry.absolute ? "X" : ""}</td>
              <td className="px-4 py-2">
                <StatusCell status={entry.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile: cards */}
      <ol className="divide-y md:hidden">
        {group.entries.map((entry, index) => (
          <li key={entry.registrationNumber} className="flex items-start gap-3 px-4 py-3">
            <span className="w-5 shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{entry.athleteName}</p>
                <StatusCell status={entry.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                Nº {entry.registrationNumber} · {entry.team}
                {entry.absolute ? " · Absoluto" : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
