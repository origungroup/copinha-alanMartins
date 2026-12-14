import { describe, expect, it } from "vitest";
import {
  getAvailableEventActions,
  getPublishBlockers,
  nextStatusFor,
  statusAfterDeadlineChange,
  type EventPublishCheck,
} from "@/server/services/event-admin-service";

const ready: EventPublishCheck = {
  status: "DRAFT",
  eventDate: new Date("2027-03-14T12:00:00Z"),
  registrationOpensAt: new Date("2026-11-01T03:00:00Z"),
  registrationClosesAt: new Date("2027-03-07T02:59:00Z"),
  priceCents: 8000,
  offersAbsolute: true,
  absolutePriceCents: 4000,
  pixKey: "pix@exemplo.com.br",
  pixMerchantName: "COPINHA",
  pixMerchantCity: "SAO PAULO",
  ageCategoryCount: 3,
  weightClassCount: 12,
};

describe("getPublishBlockers", () => {
  it("evento completo pode ser publicado", () => {
    expect(getPublishBlockers(ready)).toEqual([]);
  });

  it("aponta cada pendência", () => {
    const blockers = getPublishBlockers({
      ...ready,
      registrationOpensAt: ready.registrationClosesAt,
      registrationClosesAt: new Date("2027-04-01T00:00:00Z"),
      priceCents: 0,
      absolutePriceCents: null,
      pixKey: null,
      ageCategoryCount: 0,
      weightClassCount: 0,
    });
    expect(blockers).toHaveLength(6);
    expect(blockers.join(" ")).toMatch(/fechamento das inscrições deve ser antes da data/);
    expect(blockers.join(" ")).toMatch(/Pix/);
  });

  it("absoluto só exige valor se oferecido", () => {
    expect(getPublishBlockers({ ...ready, offersAbsolute: false, absolutePriceCents: null })).toEqual([]);
  });
});

describe("ações por status", () => {
  it("rascunho: publicar; excluir só sem inscritos", () => {
    expect(getAvailableEventActions({ status: "DRAFT", registrationsEnabled: false, registrationCount: 0 })).toEqual([
      "publish",
      "delete",
    ]);
    expect(getAvailableEventActions({ status: "DRAFT", registrationsEnabled: false, registrationCount: 2 })).toEqual([
      "publish",
    ]);
  });

  it("publicado: alterna inscrições, despublica só sem inscritos, finaliza", () => {
    expect(getAvailableEventActions({ status: "PUBLISHED", registrationsEnabled: true, registrationCount: 5 })).toEqual([
      "disableRegistrations",
      "finish",
    ]);
    expect(getAvailableEventActions({ status: "PUBLISHED", registrationsEnabled: false, registrationCount: 0 })).toEqual([
      "enableRegistrations",
      "unpublish",
      "finish",
    ]);
  });

  it("finalizado → inativar; inativo → reativar (volta a finalizado)", () => {
    expect(getAvailableEventActions({ status: "FINISHED", registrationsEnabled: false, registrationCount: 1 })).toEqual([
      "inactivate",
    ]);
    expect(getAvailableEventActions({ status: "INACTIVE", registrationsEnabled: false, registrationCount: 1 })).toEqual([
      "reactivate",
    ]);
    expect(nextStatusFor("reactivate", "INACTIVE")).toBe("FINISHED");
    expect(nextStatusFor("enableRegistrations", "PUBLISHED")).toBe("PUBLISHED");
  });
});

describe("statusAfterDeadlineChange", () => {
  const now = new Date("2026-11-25T12:00:00Z");
  it("reabre evento encerrado por prazo quando o fechamento é estendido", () => {
    expect(statusAfterDeadlineChange("REGISTRATION_CLOSED", new Date("2026-12-01T00:00:00Z"), now)).toBe("PUBLISHED");
    expect(statusAfterDeadlineChange("REGISTRATION_CLOSED", new Date("2026-11-01T00:00:00Z"), now)).toBe(
      "REGISTRATION_CLOSED",
    );
    expect(statusAfterDeadlineChange("FINISHED", new Date("2027-01-01T00:00:00Z"), now)).toBe("FINISHED");
  });
});
