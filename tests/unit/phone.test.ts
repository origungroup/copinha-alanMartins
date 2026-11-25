import { describe, expect, it } from "vitest";
import { formatPhone, isValidPhone, normalizePhone } from "@/lib/phone";

describe("phone", () => {
  it("normaliza e remove o +55", () => {
    expect(normalizePhone("(11) 98765-4321")).toBe("11987654321");
    expect(normalizePhone("+55 11 98765-4321")).toBe("11987654321");
  });

  it("valida celular (11) e fixo (10)", () => {
    expect(isValidPhone("(11) 98765-4321")).toBe(true);
    expect(isValidPhone("(11) 3456-7890")).toBe(true);
  });

  it("rejeita números inválidos", () => {
    expect(isValidPhone("(11) 88765-4321")).toBe(false); // celular sem 9
    expect(isValidPhone("(01) 3456-7890")).toBe(false); // DDD inválido
    expect(isValidPhone("98765-4321")).toBe(false); // sem DDD
  });

  it("formata progressivamente", () => {
    expect(formatPhone("")).toBe("");
    expect(formatPhone("1")).toBe("(1");
    expect(formatPhone("1198")).toBe("(11) 98");
    expect(formatPhone("1134567890")).toBe("(11) 3456-7890");
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
  });
});
