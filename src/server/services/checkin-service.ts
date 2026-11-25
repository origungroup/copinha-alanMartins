/**
 * Checagem pública de atletas (seção 5.4): filtros e agrupamento.
 * Módulo puro (sem banco): recebe as inscrições já carregadas e devolve os grupos.
 * Só trabalha com dados públicos — nunca CPF, e-mail, telefone ou nascimento.
 */

export type CheckinStatus = "PENDING_PAYMENT" | "CONFIRMED";

export interface CheckinEntry {
  registrationNumber: number;
  athleteName: string;
  team: string;
  absolute: boolean;
  status: CheckinStatus;
  divisionId: string;
  fightArea: string | null;
  belt: { id: string; name: string; displayOrder: number };
  ageCategory: { id: string; name: string; displayOrder: number };
  weightClass: { id: string; name: string; displayOrder: number };
}

export interface CheckinFilters {
  /** Busca por nome (sem diferenciar acentos/maiúsculas). */
  q?: string;
  beltId?: string;
  ageCategoryId?: string;
  weightClassId?: string;
  team?: string;
  /** Somente inscritos no absoluto (agrupa por faixa + categoria, sem peso). */
  absolute?: boolean;
}

export interface CheckinGroup {
  key: string;
  beltName: string;
  ageCategoryName: string;
  /** Nulo nos grupos do absoluto. */
  weightClassName: string | null;
  fightArea: string | null;
  entries: CheckinEntry[];
  /** Grupo com um único atleta (sem adversário) — útil para o chaveamento. */
  single: boolean;
}

/** "José Ávila" → "jose avila" */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function filterCheckinEntries(entries: readonly CheckinEntry[], filters: CheckinFilters): CheckinEntry[] {
  const terms = filters.q ? normalizeSearchText(filters.q).split(" ").filter(Boolean) : [];
  const team = filters.team ? normalizeSearchText(filters.team) : null;

  return entries.filter((entry) => {
    if (filters.absolute && !entry.absolute) return false;
    if (filters.beltId && entry.belt.id !== filters.beltId) return false;
    if (filters.ageCategoryId && entry.ageCategory.id !== filters.ageCategoryId) return false;
    if (filters.weightClassId && entry.weightClass.id !== filters.weightClassId) return false;
    if (team && normalizeSearchText(entry.team) !== team) return false;
    if (terms.length > 0) {
      const name = normalizeSearchText(entry.athleteName);
      if (!terms.every((term) => name.includes(term))) return false;
    }
    return true;
  });
}

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

/**
 * Agrupa por Faixa + Categoria de idade + Peso (a divisão), ordenando pela ordem de exibição
 * configurada. No modo absoluto, agrupa por Faixa + Categoria (sem peso).
 * Dentro do grupo, atletas em ordem alfabética.
 */
export function groupCheckinEntries(entries: readonly CheckinEntry[], absolute = false): CheckinGroup[] {
  const groups = new Map<string, { sort: number[]; group: CheckinGroup }>();

  for (const entry of entries) {
    const key = absolute ? `abs:${entry.belt.id}:${entry.ageCategory.id}` : entry.divisionId;
    let item = groups.get(key);
    if (!item) {
      item = {
        sort: [
          entry.belt.displayOrder,
          entry.ageCategory.displayOrder,
          absolute ? 0 : entry.weightClass.displayOrder,
        ],
        group: {
          key,
          beltName: entry.belt.name,
          ageCategoryName: entry.ageCategory.name,
          weightClassName: absolute ? null : entry.weightClass.name,
          fightArea: absolute ? null : entry.fightArea,
          entries: [],
          single: false,
        },
      };
      groups.set(key, item);
    }
    item.group.entries.push(entry);
  }

  return [...groups.values()]
    .sort((a, b) => {
      for (let i = 0; i < a.sort.length; i++) {
        const diff = (a.sort[i] ?? 0) - (b.sort[i] ?? 0);
        if (diff !== 0) return diff;
      }
      return 0;
    })
    .map(({ group }) => {
      const sorted = [...group.entries].sort((a, b) => collator.compare(a.athleteName, b.athleteName));
      return { ...group, entries: sorted, single: sorted.length === 1 };
    });
}

export interface CheckinFilterOptions {
  belts: Array<{ id: string; name: string }>;
  ageCategories: Array<{ id: string; name: string }>;
  weightClasses: Array<{ id: string; name: string; ageCategoryId: string }>;
  teams: string[];
}

/** Opções dos filtros a partir das inscrições existentes (só aparece o que tem atleta). */
export function buildCheckinFilterOptions(entries: readonly CheckinEntry[]): CheckinFilterOptions {
  const belts = new Map<string, { id: string; name: string; order: number }>();
  const ages = new Map<string, { id: string; name: string; order: number }>();
  const weights = new Map<string, { id: string; name: string; ageCategoryId: string; order: [number, number] }>();
  const teams = new Map<string, string>();

  for (const e of entries) {
    belts.set(e.belt.id, { id: e.belt.id, name: e.belt.name, order: e.belt.displayOrder });
    ages.set(e.ageCategory.id, { id: e.ageCategory.id, name: e.ageCategory.name, order: e.ageCategory.displayOrder });
    weights.set(e.weightClass.id, {
      id: e.weightClass.id,
      name: e.weightClass.name,
      ageCategoryId: e.ageCategory.id,
      order: [e.ageCategory.displayOrder, e.weightClass.displayOrder],
    });
    const teamKey = normalizeSearchText(e.team);
    if (!teams.has(teamKey)) teams.set(teamKey, e.team.trim());
  }

  return {
    belts: [...belts.values()].sort((a, b) => a.order - b.order).map(({ id, name }) => ({ id, name })),
    ageCategories: [...ages.values()].sort((a, b) => a.order - b.order).map(({ id, name }) => ({ id, name })),
    weightClasses: [...weights.values()]
      .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
      .map(({ id, name, ageCategoryId }) => ({ id, name, ageCategoryId })),
    teams: [...teams.values()].sort(collator.compare),
  };
}

/**
 * Lê os filtros dos parâmetros da URL (valores inválidos são ignorados).
 * O modo absoluto não é um filtro: vem da lista escolhida (`parseCheckinList`).
 */
export function parseCheckinFilters(
  params: Record<string, string | string[] | undefined>,
): Omit<CheckinFilters, "absolute"> {
  const get = (key: string): string | undefined => {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    const trimmed = first?.trim();
    return trimmed ? trimmed.slice(0, 100) : undefined;
  };
  return {
    q: get("q"),
    beltId: get("faixa"),
    ageCategoryId: get("categoria"),
    weightClassId: get("peso"),
    team: get("academia"),
  };
}

// -----------------------------------------------------------------------------
// Listas da checagem: Masculino, Feminino, Absoluto Masculino, Absoluto Feminino
// -----------------------------------------------------------------------------

export const CHECKIN_LISTS = [
  { param: "masculino", label: "Masculino", sex: "MASCULINO", absolute: false },
  { param: "feminino", label: "Feminino", sex: "FEMININO", absolute: false },
  { param: "absoluto-masculino", label: "Absoluto Masculino", sex: "MASCULINO", absolute: true },
  { param: "absoluto-feminino", label: "Absoluto Feminino", sex: "FEMININO", absolute: true },
] as const;

export type CheckinList = (typeof CHECKIN_LISTS)[number];
export type CheckinListParam = CheckinList["param"];

/** `?lista=` → lista escolhida, ou `null` (ainda não escolheu → pergunta antes de exibir). */
export function parseCheckinList(value: string | string[] | undefined): CheckinList | null {
  const v = Array.isArray(value) ? value[0] : value;
  return CHECKIN_LISTS.find((list) => list.param === v) ?? null;
}
