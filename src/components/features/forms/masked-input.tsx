"use client";

import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { formatCpf } from "@/lib/cpf";
import { formatPhone } from "@/lib/phone";

type MaskedInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  format: (value: string) => string;
};

/** Input controlado que aplica uma máscara a cada digitação. */
export function MaskedInput({ value, onChange, format, ...props }: MaskedInputProps) {
  return <Input {...props} value={value} onChange={(event) => onChange(format(event.target.value))} />;
}

type SpecificMaskProps = Omit<MaskedInputProps, "format">;

export function CpfInput(props: SpecificMaskProps) {
  return <MaskedInput inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" maxLength={14} {...props} format={formatCpf} />;
}

export function PhoneInput(props: SpecificMaskProps) {
  return <MaskedInput type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" maxLength={15} {...props} format={formatPhone} />;
}
