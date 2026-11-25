import { beforeEach, describe, expect, it } from "vitest";
import type { EventRegistrationData } from "@/lib/validation/athlete";
import {
  AlreadyRegisteredError,
  calculatePaymentDueDate,
  calculateRegistrationAmount,
  createEventRegistration,
  getRegistrationAvailability,
  RegistrationClosedError,
  resolveRegistrationCategory,
  shouldAutoClose,
  type PersistRegistrationCommand,
  type RegistrationDeps,
  type RegistrationEvent,
  type RegistrationWindow,
} from "@/server/services/registration-service";
import { createFakeAthleteDeps, createFakeState, d, EVENT_STRUCTURE, KID_DATA, kidRecord, LEGAL, NOW } from "./fixtures";

const openWindow: RegistrationWindow = {
  status: "PUBLISHED",
  registrationsEnabled: true,
  registrationOpensAt: new Date("2026-11-01T00:00:00.000Z"),
  registrationClosesAt: new Date("2027-03-07T02:59:59.000Z"),
};

const EVENT: RegistrationEvent = {
  ...openWindow,
  id: "ev1",
  name: "Copinha 2027",
  eventDate: d("2027-03-14"),
  priceCents: 8000,
  offersAbsolute: true,
  absolutePriceCents: 4000,
  structure: EVENT_STRUCTURE,
};

describe("getRegistrationAvailability (regra 3)", () => {
  it("aberta: publicado, habilitado e dentro do prazo", () => {
    expect(getRegistrationAvailability(openWindow, NOW)).toEqual({ open: true });
  });

  it("fechada após o prazo, mesmo com status PUBLISHED", () => {
    expect(getRegistrationAvailability(openWindow, new Date("2027-03-07T03:00:00.000Z"))).toEqual({
      open: false,
      reason: "CLOSED",
    });
  });

  it("bloqueada quando desabilitada manualmente, antes da abertura ou não publicada", () => {
    expect(getRegistrationAvailability({ ...openWindow, registrationsEnabled: false }, NOW)).toEqual({
      open: false,
      reason: "DISABLED",
    });
    expect(getRegistrationAvailability(openWindow, new Date("2026-10-31T00:00:00.000Z"))).toEqual({
      open: false,
      reason: "NOT_OPEN_YET",
    });
    for (const status of ["DRAFT", "INACTIVE"] as const) {
      expect(getRegistrationAvailability({ ...openWindow, status }, NOW)).toEqual({ open: false, reason: "NOT_PUBLISHED" });
    }
    for (const status of ["REGISTRATION_CLOSED", "FINISHED"] as const) {
      expect(getRegistrationAvailability({ ...openWindow, status }, NOW)).toEqual({ open: false, reason: "CLOSED" });
    }
  });

  it("fechamento automático só para publicados com prazo vencido", () => {
    const after = new Date("2027-03-08T00:00:00.000Z");
    expect(shouldAutoClose(openWindow, after)).toBe(true);
    expect(shouldAutoClose(openWindow, NOW)).toBe(false);
    expect(shouldAutoClose({ ...openWindow, status: "DRAFT" }, after)).toBe(false);
  });
});

describe("valores e vencimento", () => {
  it("soma o absoluto somente se escolhido e oferecido", () => {
    expect(calculateRegistrationAmount(EVENT, false)).toBe(8000);
    expect(calculateRegistrationAmount(EVENT, true)).toBe(12000);
    expect(calculateRegistrationAmount({ ...EVENT, offersAbsolute: false }, true)).toBe(8000);
  });

  it("vencimento em 72h, limitado ao fim do prazo de inscrição", () => {
    expect(calculatePaymentDueDate(openWindow.registrationClosesAt, NOW)).toEqual(new Date("2026-11-28T12:00:00.000Z"));
    const nearDeadline = new Date("2027-03-06T12:00:00.000Z");
    expect(calculatePaymentDueDate(openWindow.registrationClosesAt, nearDeadline)).toEqual(openWindow.registrationClosesAt);
  });
});

describe("resolveRegistrationCategory (regras 1 e 2)", () => {
  it("categoria pelo ano de nascimento e pesos do sexo/categoria", () => {
    const result = resolveRegistrationCategory(EVENT_STRUCTURE, d("2020-12-31"), "MASCULINO");
    expect(result.ageCategory?.id).toBe("mirim");
    expect(result.weightClasses.map((w) => w.id)).toEqual(["m-21", "m-24"]);
  });

  it("sem categoria → sem pesos", () => {
    const result = resolveRegistrationCategory(EVENT_STRUCTURE, d("2000-01-01"), "MASCULINO");
    expect(result.ageCategory).toBeNull();
    expect(result.weightClasses).toEqual([]);
  });
});

describe("createEventRegistration", () => {
  let persisted: PersistRegistrationCommand[];
  let existing: boolean;
  let persistError: Error | null;
  let deps: RegistrationDeps;

  const input = (overrides: Partial<EventRegistrationData> = {}): EventRegistrationData => ({
    ...KID_DATA,
    weightClassId: "m-24",
    absolute: false,
    ...overrides,
  });

  beforeEach(() => {
    const state = createFakeState();
    state.athletes.set("a1", kidRecord({ currentWeightClassId: null, currentWeightClassEventId: null }));
    const athleteDeps = createFakeAthleteDeps(state);
    persisted = [];
    existing = false;
    persistError = null;
    deps = {
      findBeltById: athleteDeps.findBeltById,
      findAthleteForEdit: athleteDeps.findAthleteForEdit,
      async findRegistrationEvent(id) {
        return id === EVENT.id ? EVENT : null;
      },
      async findExistingRegistration() {
        return existing ? { registrationNumber: 7 } : null;
      },
      async persistRegistration(cmd) {
        if (persistError) throw persistError;
        persisted.push(cmd);
        return { registrationNumber: 42 };
      },
    };
  });

  const run = (overrides: Partial<EventRegistrationData> = {}, now = NOW) =>
    createEventRegistration(deps, { eventId: "ev1", athleteId: "a1", input: input(overrides) }, LEGAL, now);

  it("cria a inscrição com snapshot, divisão, valor e atualização do cadastro", async () => {
    expect(await run({ absolute: true, team: "Nova Equipe" })).toEqual({ ok: true, registrationNumber: 42 });
    const cmd = persisted[0];
    expect(cmd?.division).toEqual({ sex: "MASCULINO", beltId: "branca", ageCategoryId: "mirim", weightClassId: "m-24" });
    expect(cmd?.snapshot).toEqual({
      athleteName: "Arthur Silva Santos",
      athleteSex: "MASCULINO",
      beltName: "Branca",
      ageCategoryName: "Mirim (6/7 anos)",
      weightClassName: "21,1kg a 24kg",
      team: "Nova Equipe",
    });
    expect(cmd?.amountCents).toBe(12000);
    // O peso escolhido e os dados alterados vão para o cadastro.
    expect(cmd?.profile.fields.currentWeightClassId).toBe("m-24");
    expect(cmd?.profile.fields.team).toBe("Nova Equipe");
    expect(cmd?.profile.changed).toBe(true);
  });

  it("recusa fora do prazo", async () => {
    expect(await run({}, new Date("2027-04-01T00:00:00.000Z"))).toEqual({ ok: false, reason: "REGISTRATION_CLOSED" });
  });

  it("recusa inscrição duplicada (checagem prévia e corrida)", async () => {
    existing = true;
    expect(await run()).toEqual({ ok: false, reason: "ALREADY_REGISTERED" });
    existing = false;
    persistError = new AlreadyRegisteredError();
    expect(await run()).toEqual({ ok: false, reason: "ALREADY_REGISTERED" });
  });

  it("recusa quando o prazo fecha durante a transação", async () => {
    persistError = new RegistrationClosedError();
    expect(await run()).toEqual({ ok: false, reason: "REGISTRATION_CLOSED" });
  });

  it("recusa peso incompatível com a categoria/sexo", async () => {
    expect(await run({ weightClassId: "f-21" })).toEqual({ ok: false, reason: "INVALID_WEIGHT_CLASS" });
    expect(await run({ weightClassId: "i-24" })).toEqual({ ok: false, reason: "INVALID_WEIGHT_CLASS" });
  });

  it("recusa atleta sem categoria de idade no evento", async () => {
    expect(await run({ birthDate: d("2000-01-01"), guardianName: null, guardianCpf: null, beltId: "branca" })).toEqual({
      ok: false,
      reason: "NO_AGE_CATEGORY",
    });
  });

  it("recusa absoluto quando o evento não oferece", async () => {
    deps.findRegistrationEvent = async () => ({ ...EVENT, offersAbsolute: false });
    expect(await run({ absolute: true })).toEqual({ ok: false, reason: "ABSOLUTE_NOT_OFFERED" });
  });

  it("recusa faixa incompatível e evento inexistente", async () => {
    expect(await run({ beltId: "azul" })).toEqual({ ok: false, reason: "INVALID_BELT" });
    expect(
      await createEventRegistration(deps, { eventId: "x", athleteId: "a1", input: input() }, LEGAL, NOW),
    ).toEqual({ ok: false, reason: "EVENT_NOT_FOUND" });
  });
});
