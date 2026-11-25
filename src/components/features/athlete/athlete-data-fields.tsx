"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import {
  Controller,
  useFormContext,
  useWatch,
  type FieldValues,
  type Path,
  type UseFormSetError,
} from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { CpfInput, PhoneInput } from "@/components/features/forms/masked-input";
import { ageFromDateInput, isMinorFromDateInput, todayDateInput } from "@/components/features/athlete/athlete-age";
import { BRAZILIAN_STATES } from "@/lib/brazil";
import type { AthleteDataFormValues } from "@/lib/validation/athlete";
import { filterBeltsForAge, type BeltAudienceValue } from "@/server/services/belt-rules";

export interface BeltOption {
  id: string;
  name: string;
  audience: BeltAudienceValue;
}

interface AthleteDataFieldsProps {
  belts: readonly BeltOption[];
  /** Campo de CPF: editável no cadastro, somente leitura nos demais formulários. */
  cpfField: ReactNode;
  /** Conteúdo extra no bloco "Jiu-Jitsu" (ex.: peso, absoluto). */
  jiuJitsuExtra?: ReactNode;
  jiuJitsuNote?: ReactNode;
}

/**
 * Campos do atleta compartilhados por cadastro, "Meus dados" e inscrição.
 * Deve ser usado dentro de um <FormProvider> cujo formulário contenha `AthleteDataFormValues`.
 */
export function AthleteDataFields({ belts, cpfField, jiuJitsuExtra, jiuJitsuNote }: AthleteDataFieldsProps) {
  const fid = useFieldIds();
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useFormContext<AthleteDataFormValues>();

  const birthDate = useWatch({ control, name: "birthDate" });
  const beltId = useWatch({ control, name: "beltId" });
  const age = ageFromDateInput(birthDate);
  const minor = isMinorFromDateInput(birthDate);
  const availableBelts = useMemo(() => (age === null ? [] : filterBeltsForAge(belts, age)), [age, belts]);

  // Se a data de nascimento mudar e a faixa escolhida deixar de ser válida, limpa a escolha.
  useEffect(() => {
    if (beltId && age !== null && !availableBelts.some((b) => b.id === beltId)) {
      setValue("beltId", "", { shouldDirty: true });
    }
  }, [age, beltId, availableBelts, setValue]);

  const err = (name: keyof AthleteDataFormValues) => errors[name]?.message;

  return (
    <>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Dados pessoais</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {cpfField}

          <FormField id={fid("birthDate")} label="Data de nascimento" error={err("birthDate")} required>
            <Input type="date" max={todayDateInput()} {...fieldA11y(fid("birthDate"), err("birthDate"))} {...register("birthDate")} />
          </FormField>

          <FormField id={fid("fullName")} label="Nome completo" error={err("fullName")} required className="sm:col-span-2">
            <Input autoComplete="name" {...fieldA11y(fid("fullName"), err("fullName"))} {...register("fullName")} />
          </FormField>

          <FormField id={fid("sex")} label="Sexo" error={err("sex")} required className="sm:col-span-2">
            <Controller
              control={control}
              name="sex"
              render={({ field }) => (
                <RadioGroup
                  {...fieldA11y(fid("sex"), err("sex"))}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex gap-6"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="MASCULINO" id={fid("sex-m")} />
                    <Label htmlFor={fid("sex-m")} className="font-normal">
                      Masculino
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="FEMININO" id={fid("sex-f")} />
                    <Label htmlFor={fid("sex-f")} className="font-normal">
                      Feminino
                    </Label>
                  </div>
                </RadioGroup>
              )}
            />
          </FormField>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Contato</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("email")} label="E-mail" error={err("email")} required>
            <Input type="email" autoComplete="email" {...fieldA11y(fid("email"), err("email"))} {...register("email")} />
          </FormField>

          <FormField id={fid("phone")} label="Telefone (com DDD)" error={err("phone")} required>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <PhoneInput
                  {...fieldA11y(fid("phone"), err("phone"))}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
          </FormField>

          <FormField id={fid("city")} label="Cidade" error={err("city")} required>
            <Input autoComplete="address-level2" {...fieldA11y(fid("city"), err("city"))} {...register("city")} />
          </FormField>

          <FormField id={fid("state")} label="Estado" error={err("state")} required>
            <Controller
              control={control}
              name="state"
              render={({ field }) => (
                <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" {...fieldA11y(fid("state"), err("state"))} ref={field.ref}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {BRAZILIAN_STATES.map((s) => (
                      <SelectItem key={s.uf} value={s.uf}>
                        {s.uf} — {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Jiu-Jitsu</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("team")} label="Academia / equipe" error={err("team")} required>
            <Input autoComplete="organization" {...fieldA11y(fid("team"), err("team"))} {...register("team")} />
          </FormField>

          <FormField
            id={fid("beltId")}
            label="Faixa"
            error={err("beltId")}
            description={age === null ? "Informe a data de nascimento para ver as faixas disponíveis." : undefined}
            required
          >
            <Controller
              control={control}
              name="beltId"
              render={({ field }) => (
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={availableBelts.length === 0}
                >
                  <SelectTrigger className="w-full" {...fieldA11y(fid("beltId"), err("beltId"), age === null)} ref={field.ref}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableBelts.map((belt) => (
                      <SelectItem key={belt.id} value={belt.id}>
                        {belt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          {jiuJitsuExtra}
        </div>
        {jiuJitsuNote}
      </fieldset>

      {minor ? (
        <fieldset className="space-y-4">
          <legend className="mb-2 text-lg font-semibold">Responsável legal</legend>
          <p className="text-sm text-muted-foreground">
            O atleta é menor de idade. Informe os dados do responsável legal, que autoriza a participação.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id={fid("guardianName")} label="Nome do responsável" error={err("guardianName")} required>
              <Input {...fieldA11y(fid("guardianName"), err("guardianName"))} {...register("guardianName")} />
            </FormField>
            <FormField id={fid("guardianCpf")} label="CPF do responsável" error={err("guardianCpf")} required>
              <Controller
                control={control}
                name="guardianCpf"
                render={({ field }) => (
                  <CpfInput
                    {...fieldA11y(fid("guardianCpf"), err("guardianCpf"))}
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  />
                )}
              />
            </FormField>
          </div>
        </fieldset>
      ) : null}
    </>
  );
}

/** CPF exibido (mascarado) e não editável. */
export function ReadonlyCpfField({ maskedCpf }: { maskedCpf: string }) {
  const fid = useFieldIds();
  return (
    <FormField id={fid("cpf-readonly")} label="CPF" description="O CPF não pode ser alterado. Fale com a organização se necessário.">
      <Input id={fid("cpf-readonly")} value={maskedCpf} readOnly disabled aria-describedby={`${fid("cpf-readonly")}-description`} />
    </FormField>
  );
}

/** Aplica erros de campo vindos do servidor apenas nos campos conhecidos do formulário. */
export function applyServerFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string> | undefined,
  allowed: readonly Path<T>[],
  setError: UseFormSetError<T>,
): void {
  for (const [field, message] of Object.entries(fieldErrors ?? {})) {
    const name = allowed.find((n) => n === field);
    if (name) setError(name, { message }, { shouldFocus: true });
  }
}

export const ATHLETE_DATA_FIELDS = [
  "fullName",
  "email",
  "phone",
  "city",
  "state",
  "birthDate",
  "sex",
  "team",
  "beltId",
  "guardianName",
  "guardianCpf",
] as const satisfies ReadonlyArray<keyof AthleteDataFormValues>;
