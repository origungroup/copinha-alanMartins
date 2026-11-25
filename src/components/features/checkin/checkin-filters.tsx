"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import type {
  CheckinFilterOptions,
  CheckinFilters as Filters,
  CheckinListParam,
} from "@/server/services/checkin-service";

const ALL = "__all__";
const SEARCH_DEBOUNCE_MS = 300;

type UrlFilters = Omit<Filters, "absolute">;

interface CheckinFiltersProps {
  /** Caminho da checagem do evento (ex.: /checagem/copinha-2027). */
  basePath: string;
  list: CheckinListParam;
  /** Listas do absoluto não têm peso. */
  absolute: boolean;
  current: UrlFilters;
  options: CheckinFilterOptions;
}

function toParams(list: string, f: UrlFilters): URLSearchParams {
  const params = new URLSearchParams({ lista: list });
  const entries: Array<[string, string | undefined]> = [
    ["q", f.q],
    ["faixa", f.beltId],
    ["categoria", f.ageCategoryId],
    ["peso", f.weightClassId],
    ["academia", f.team],
  ];
  for (const [key, value] of entries) if (value) params.set(key, value);
  return params;
}

/** Filtros da checagem. Refletidos na URL (link compartilhável); a lista é filtrada no servidor. */
export function CheckinFilters({ basePath, list, absolute, current, options }: CheckinFiltersProps) {
  const fid = useFieldIds();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(current.q ?? "");
  const lastPushedSearch = useRef(current.q ?? "");

  const navigate = (next: UrlFilters) => {
    const query = toParams(list, next).toString();
    startTransition(() => router.replace(`${basePath}?${query}`, { scroll: false }));
  };

  // Busca por nome com debounce.
  useEffect(() => {
    const value = search.trim();
    if (value === lastPushedSearch.current) return;
    const timer = setTimeout(() => {
      lastPushedSearch.current = value;
      navigate({ ...current, q: value || undefined });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // `navigate`/`current` mudam a cada render; o efeito só deve reagir à digitação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const update = (patch: Partial<UrlFilters>) => navigate({ ...current, q: search.trim() || undefined, ...patch });

  const weightOptions = current.ageCategoryId
    ? options.weightClasses.filter((w) => w.ageCategoryId === current.ageCategoryId)
    : options.weightClasses;

  const hasFilters = Boolean(
    current.q || current.beltId || current.ageCategoryId || current.weightClassId || current.team,
  );

  const selectFilter = (
    name: string,
    label: string,
    value: string | undefined,
    items: Array<{ value: string; label: string }>,
    onChange: (value: string | undefined) => void,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={fid(name)} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <SelectTrigger id={fid(name)} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Todas</SelectItem>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <section aria-label="Filtros" className="space-y-3 rounded-lg border p-4" aria-busy={pending}>
      <div className="space-y-1.5">
        <Label htmlFor={fid("q")} className="text-xs text-muted-foreground">
          Buscar atleta
        </Label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={fid("q")}
            type="search"
            placeholder="Nome do atleta"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
            autoComplete="off"
          />
        </div>
      </div>

      <div className={absolute ? "grid gap-3 sm:grid-cols-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-4"}>
        {selectFilter(
          "faixa",
          "Faixa",
          current.beltId,
          options.belts.map((b) => ({ value: b.id, label: b.name })),
          (beltId) => update({ beltId }),
        )}
        {selectFilter(
          "categoria",
          "Categoria",
          current.ageCategoryId,
          options.ageCategories.map((c) => ({ value: c.id, label: c.name })),
          // Ao trocar a categoria, o peso escolhido pode deixar de existir.
          (ageCategoryId) => update({ ageCategoryId, weightClassId: undefined }),
        )}
        {absolute
          ? null
          : selectFilter(
              "peso",
              "Peso",
              current.weightClassId,
              weightOptions.map((w) => ({ value: w.id, label: w.name })),
              (weightClassId) => update({ weightClassId }),
            )}
        {selectFilter(
          "academia",
          "Academia",
          current.team,
          options.teams.map((t) => ({ value: t, label: t })),
          (team) => update({ team }),
        )}
      </div>

      {hasFilters ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              lastPushedSearch.current = "";
              navigate({});
            }}
          >
            <XIcon data-icon="inline-start" />
            Limpar filtros
          </Button>
        </div>
      ) : null}
    </section>
  );
}
