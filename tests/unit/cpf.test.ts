import { describe, expect, it } from "vitest";
import { buildCpf, formatCpf, isValidCpf, maskCpf, normalizeCpf } from "@/lib/cpf";

describe("cpf", () => {
  it("normaliza removendo tudo que não é dígito", () => {
    expect(normalizeCpf("529.982.247-25")).toBe("52998224725");
    expect(normalizeCpf(" 529 982 247 25 ")).toBe("52998224725");
  });

  it("aceita CPFs válidos com e sem máscara", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("111.444.777-35")).toBe(true);
  });

  it("rejeita dígito verificador incorreto", () => {
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.444.777-53")).toBe(false);
  });

  it("rejeita sequências repetidas e tamanhos incorretos", () => {
    expect(isValidCpf("000.000.000-00")).toBe(false);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(isValidCpf("1234567890")).toBe(false);
    expect(isValidCpf("")).toBe(false);
  });

  it("formata progressivamente (máscara de input)", () => {
    expect(formatCpf("529")).toBe("529");
    expect(formatCpf("5299")).toBe("529.9");
    expect(formatCpf("5299822")).toBe("529.982.2");
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
    expect(formatCpf("529982247259999")).toBe("529.982.247-25");
  });

  it("mascara para exibição sem expor o CPF completo", () => {
    expect(maskCpf("52998224725")).toBe("***.982.247-**");
    expect(maskCpf("123")).toBe("***.***.***-**");
  });

  it("gera CPFs válidos a partir de 9 dígitos", () => {
    expect(buildCpf("529982247")).toBe("52998224725");
    for (const base of ["123456789", "987654321", "100000000"]) {
      expect(isValidCpf(buildCpf(base))).toBe(true);
    }
    expect(() => buildCpf("123")).toThrow();
  });
});
