import { beforeEach, describe, expect, it } from "vitest";
import { adminUpdateAthlete, type AdminAthleteDeps, type ProfileChange } from "@/server/services/athlete-service";
import { createFakeAthleteDeps, createFakeState, KID_CPF, KID_DATA, kidRecord, LEGAL, NOW, type FakeState } from "./fixtures";

const OTHER_CPF = "11144477735";
const NEW_CPF = "39053344705";

let state: FakeState;
let saved: Array<{ id: string; change: ProfileChange; newCpf: string | null; adminUserId: string }>;
let deps: AdminAthleteDeps;

beforeEach(() => {
  state = createFakeState();
  state.athletes.set("a1", kidRecord());
  state.athletes.set("a2", kidRecord({ id: "a2", cpf: OTHER_CPF }));
  saved = [];
  const base = createFakeAthleteDeps(state);
  deps = {
    findAthleteForEdit: base.findAthleteForEdit,
    findAthleteIdentityByCpf: base.findAthleteIdentityByCpf,
    findBeltById: base.findBeltById,
    findEventWeightStructure: base.findEventWeightStructure,
    async saveAdminUpdate(id, change, newCpf, adminUserId) {
      saved.push({ id, change, newCpf, adminUserId });
    },
  };
});

const run = (overrides: Partial<typeof KID_DATA & { cpf: string }> = {}) =>
  adminUpdateAthlete(deps, "a1", { cpf: KID_CPF, ...KID_DATA, guardianCpf: OTHER_CPF, ...overrides }, "admin1", LEGAL, NOW);

describe("adminUpdateAthlete", () => {
  it("permite trocar o CPF e registra antes/depois mascarados", async () => {
    expect(await run({ cpf: NEW_CPF, guardianCpf: OTHER_CPF })).toEqual({ ok: true, weightCleared: false });
    expect(saved[0]?.newCpf).toBe(NEW_CPF);
    expect(saved[0]?.adminUserId).toBe("admin1");
    expect(saved[0]?.change.before.cpf).toBe("***982247**");
    expect(saved[0]?.change.after.cpf).not.toContain(NEW_CPF);
  });

  it("bloqueia CPF que pertence a outro atleta", async () => {
    expect(await run({ cpf: OTHER_CPF, guardianCpf: NEW_CPF })).toEqual({ ok: false, reason: "CPF_TAKEN" });
    expect(saved).toHaveLength(0);
  });

  it("sem alteração não grava; mudança de sexo limpa o peso incompatível", async () => {
    await run();
    expect(saved).toHaveLength(0);
    expect(await run({ sex: "FEMININO" })).toEqual({ ok: true, weightCleared: true });
    expect(saved[0]?.change.fields.currentWeightClassId).toBeNull();
    expect(saved[0]?.newCpf).toBeNull();
  });

  it("valida faixa e responsável", async () => {
    expect(await run({ beltId: "azul" })).toEqual({ ok: false, reason: "INVALID_BELT" });
    expect(await run({ guardianCpf: KID_CPF })).toEqual({ ok: false, reason: "INVALID_GUARDIAN" });
  });
});
