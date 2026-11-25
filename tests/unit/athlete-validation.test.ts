import { describe, expect, it } from "vitest";
import { athleteRegistrationSchema, type AthleteRegistrationInput } from "@/lib/validation/athlete";

function yearsAgo(years: number): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

const adult: AthleteRegistrationInput = {
  cpf: "529.982.247-25",
  fullName: "  João   Pereira  ",
  email: " JOAO@Exemplo.com.br ",
  phone: "(11) 98765-4321",
  city: "São Paulo",
  state: "SP",
  birthDate: yearsAgo(25),
  sex: "MASCULINO",
  team: "Equipe Alan Martins",
  beltId: "belt-1",
  acceptTerms: true,
  guardianName: "",
  guardianCpf: "",
};

describe("athleteRegistrationSchema", () => {
  it("normaliza CPF, telefone, e-mail e espaços do nome", () => {
    const data = athleteRegistrationSchema.parse(adult);
    expect(data.cpf).toBe("52998224725");
    expect(data.phone).toBe("11987654321");
    expect(data.email).toBe("joao@exemplo.com.br");
    expect(data.fullName).toBe("João Pereira");
    expect(data.guardianName).toBeNull();
    expect(data.guardianCpf).toBeNull();
  });

  it("exige aceite dos termos", () => {
    const result = athleteRegistrationSchema.safeParse({ ...adult, acceptTerms: false });
    expect(result.success).toBe(false);
  });

  it("exige nome e sobrenome", () => {
    const result = athleteRegistrationSchema.safeParse({ ...adult, fullName: "João" });
    expect(result.success).toBe(false);
  });

  it("rejeita UF inválida e data de nascimento no futuro", () => {
    expect(athleteRegistrationSchema.safeParse({ ...adult, state: "XX" }).success).toBe(false);
    expect(athleteRegistrationSchema.safeParse({ ...adult, birthDate: yearsAgo(-1) }).success).toBe(false);
  });

  it("menor de idade exige responsável legal com CPF válido e diferente do atleta", () => {
    const kid = { ...adult, birthDate: yearsAgo(8) };

    const missing = athleteRegistrationSchema.safeParse(kid);
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const paths = missing.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("guardianName");
      expect(paths).toContain("guardianCpf");
    }

    const sameCpf = athleteRegistrationSchema.safeParse({
      ...kid,
      guardianName: "Maria Pereira",
      guardianCpf: adult.cpf,
    });
    expect(sameCpf.success).toBe(false);

    const ok = athleteRegistrationSchema.parse({
      ...kid,
      guardianName: "Maria Pereira",
      guardianCpf: "111.444.777-35",
    });
    expect(ok.guardianCpf).toBe("11144477735");
    expect(ok.guardianName).toBe("Maria Pereira");
  });
});
