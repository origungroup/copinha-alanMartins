/** Dados e fakes compartilhados pelos testes de serviços. */
import type { AthleteData } from "@/lib/validation/athlete";
import {
  CpfAlreadyRegisteredError,
  type AthleteEditableRecord,
  type AthleteServiceDeps,
  type BeltRecord,
  type EventWeightStructure,
  type ProfileChange,
} from "@/server/services/athlete-service";

export const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const NOW = new Date("2026-11-25T12:00:00.000Z");
export const LEGAL = { termsVersion: "t1", privacyVersion: "p1" };

export const BELTS: BeltRecord[] = [
  { id: "branca", name: "Branca", audience: "AMBOS", active: true },
  { id: "cinza", name: "Cinza", audience: "INFANTIL", active: true },
  { id: "azul", name: "Azul", audience: "ADULTO", active: true },
  { id: "antiga", name: "Antiga", audience: "AMBOS", active: false },
];

export const EVENT_STRUCTURE: EventWeightStructure = {
  eventId: "ev1",
  eventName: "Copinha 2027",
  eventDate: d("2027-03-14"),
  ageCategories: [
    { id: "mirim", name: "Mirim (6/7 anos)", minAge: 6, maxAge: 7, displayOrder: 1 },
    { id: "infantil", name: "Infantil (8/9 anos)", minAge: 8, maxAge: 9, displayOrder: 2 },
  ],
  weightClasses: [
    { id: "m-21", name: "Até 21kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: null, maxKg: 21, displayOrder: 1 },
    { id: "m-24", name: "21,1kg a 24kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: 21, maxKg: 24, displayOrder: 2 },
    { id: "f-21", name: "Até 21kg", sex: "FEMININO", ageCategoryId: "mirim", minKg: null, maxKg: 21, displayOrder: 1 },
    { id: "i-24", name: "Até 24kg", sex: "MASCULINO", ageCategoryId: "infantil", minKg: null, maxKg: 24, displayOrder: 1 },
  ],
};

/** Atleta de 6 anos em 2027 (Mirim), menor de idade. */
export const KID_DATA: AthleteData = {
  fullName: "Arthur Silva Santos",
  email: "arthur@exemplo.com.br",
  phone: "11987654321",
  city: "São Paulo",
  state: "SP",
  birthDate: d("2020-05-10"),
  sex: "MASCULINO",
  team: "Equipe Alan Martins",
  beltId: "branca",
  guardianName: "Maria Silva",
  guardianCpf: "11144477735",
};

export const KID_CPF = "52998224725";

export function kidRecord(overrides: Partial<AthleteEditableRecord> = {}): AthleteEditableRecord {
  return {
    id: "a1",
    cpf: KID_CPF,
    ...KID_DATA,
    currentWeightClassId: "m-21",
    currentWeightClassEventId: "ev1",
    ...overrides,
  };
}

export interface FakeState {
  athletes: Map<string, AthleteEditableRecord>;
  saved: Array<{ id: string; change: ProfileChange }>;
  raceOnCreate: boolean;
}

export function createFakeState(): FakeState {
  return { athletes: new Map(), saved: [], raceOnCreate: false };
}

export function createFakeAthleteDeps(state: FakeState): AthleteServiceDeps {
  return {
    async findAthleteIdentityByCpf(cpf) {
      const athlete = [...state.athletes.values()].find((a) => a.cpf === cpf);
      return athlete ? { id: athlete.id, birthDate: athlete.birthDate } : null;
    },
    async findBeltById(id) {
      return BELTS.find((b) => b.id === id) ?? null;
    },
    async createAthlete(data, consent) {
      if (state.raceOnCreate) throw new CpfAlreadyRegisteredError();
      const id = `a${state.athletes.size + 1}`;
      state.athletes.set(id, {
        id,
        ...data,
        guardianName: consent.guardianName,
        guardianCpf: consent.guardianCpf,
        currentWeightClassId: null,
        currentWeightClassEventId: null,
      });
      return { id };
    },
    async findAthleteForEdit(id) {
      return state.athletes.get(id) ?? null;
    },
    async findEventWeightStructure(eventId) {
      return eventId === EVENT_STRUCTURE.eventId ? EVENT_STRUCTURE : null;
    },
    async saveAthleteProfile(id, change) {
      state.saved.push({ id, change });
    },
  };
}
