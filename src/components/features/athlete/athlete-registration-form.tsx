"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { CpfInput, PhoneInput } from "@/components/features/forms/masked-input";
import {
  ageFromDateInput,
  isMinorFromDateInput,
  todayDateInput,
} from "@/components/features/athlete/athlete-age";
import { BRAZILIAN_STATES } from "@/lib/brazil";
import {
  athleteRegistrationSchema,
  type AthleteRegistrationData,
  type AthleteRegistrationInput,
} from "@/lib/validation/athlete";
import { filterBeltsForAge, type BeltAudienceValue } from "@/server/services/belt-rules";
import { registerAthleteAction } from "@/server/actions/athlete-actions";

export interface BeltOption {
  id: string;
  name: string;
  audience: BeltAudienceValue;
}

const FIELD_NAMES = [
  "cpf",
  "fullName",
  "email",
  "phone",
  "city",
  "state",
  "birthDate",
  "sex",
  "team",
  "beltId",
  "acceptTerms",
  "guardianName",
  "guardianCpf",
] as const satisfies ReadonlyArray<keyof AthleteRegistrationInput>;

type FieldName = (typeof FIELD_NAMES)[number];

function isFieldName(value: string): value is FieldName {
  return (FIELD_NAMES as readonly string[]).includes(value);
}

const DEFAULT_VALUES: AthleteRegistrationInput = {
  cpf: "",
  fullName: "",
  email: "",
  phone: "",
  city: "",
  state: "",
  birthDate: "",
  sex: "" as AthleteRegistrationInput["sex"],
  team: "",
  beltId: "",
  acceptTerms: false,
  guardianName: "",
  guardianCpf: "",
};

export function AthleteRegistrationForm({ belts }: { belts: readonly BeltOption[] }) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [cpfTaken, setCpfTaken] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors },
  } = useForm<AthleteRegistrationInput, unknown, AthleteRegistrationData>({
    resolver: zodResolver(athleteRegistrationSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const birthDate = useWatch({ control, name: "birthDate" });
  const beltId = useWatch({ control, name: "beltId" });
  const age = ageFromDateInput(birthDate);
  const minor = isMinorFromDateInput(birthDate);
  const availableBelts = useMemo(() => (age === null ? [] : filterBeltsForAge(belts, age)), [age, belts]);

  // Se a data de nascimento mudar e a faixa escolhida deixar de ser válida, limpa a escolha.
  useEffect(() => {
    if (beltId && age !== null && !availableBelts.some((b) => b.id === beltId)) {
      setValue("beltId", "");
    }
  }, [age, beltId, availableBelts, setValue]);

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    setCpfTaken(false);
    startTransition(async () => {
      const result = await registerAthleteAction(getValues());
      if (result.ok) return; // sucesso redireciona para Meus dados
      if (result.code === "CPF_TAKEN") setCpfTaken(true);
      if (result.error) setFormError(result.error);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (isFieldName(field)) setError(field, { message }, { shouldFocus: true });
      }
    });
  });

  const err = (name: FieldName) => errors[name]?.message;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {cpfTaken ? (
        <Alert>
          <AlertTitle>Este CPF já possui cadastro</AlertTitle>
          <AlertDescription>
            <p>
              Já tem cadastro?{" "}
              <Link href="/meus-dados" className="font-medium text-foreground underline underline-offset-4">
                Acesse aqui
              </Link>{" "}
              com seu CPF e data de nascimento.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}
      {formError && !cpfTaken ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {/* Dados pessoais */}
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Dados pessoais</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="cpf" label="CPF" error={err("cpf")} required>
            <Controller
              control={control}
              name="cpf"
              render={({ field }) => (
                <CpfInput
                  {...fieldA11y("cpf", err("cpf"))}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
          </FormField>

          <FormField id="birthDate" label="Data de nascimento" error={err("birthDate")} required>
            <Input type="date" max={todayDateInput()} {...fieldA11y("birthDate", err("birthDate"))} {...register("birthDate")} />
          </FormField>

          <FormField id="fullName" label="Nome completo" error={err("fullName")} required className="sm:col-span-2">
            <Input autoComplete="name" {...fieldA11y("fullName", err("fullName"))} {...register("fullName")} />
          </FormField>

          <FormField id="sex" label="Sexo" error={err("sex")} required className="sm:col-span-2">
            <Controller
              control={control}
              name="sex"
              render={({ field }) => (
                <RadioGroup
                  {...fieldA11y("sex", err("sex"))}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex gap-6"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="MASCULINO" id="sex-m" />
                    <Label htmlFor="sex-m" className="font-normal">
                      Masculino
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="FEMININO" id="sex-f" />
                    <Label htmlFor="sex-f" className="font-normal">
                      Feminino
                    </Label>
                  </div>
                </RadioGroup>
              )}
            />
          </FormField>
        </div>
      </fieldset>

      {/* Contato */}
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Contato</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="email" label="E-mail" error={err("email")} required>
            <Input type="email" autoComplete="email" {...fieldA11y("email", err("email"))} {...register("email")} />
          </FormField>

          <FormField id="phone" label="Telefone (com DDD)" error={err("phone")} required>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <PhoneInput
                  {...fieldA11y("phone", err("phone"))}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
          </FormField>

          <FormField id="city" label="Cidade" error={err("city")} required>
            <Input autoComplete="address-level2" {...fieldA11y("city", err("city"))} {...register("city")} />
          </FormField>

          <FormField id="state" label="Estado" error={err("state")} required>
            <Controller
              control={control}
              name="state"
              render={({ field }) => (
                <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" {...fieldA11y("state", err("state"))} ref={field.ref}>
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

      {/* Jiu-Jitsu */}
      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Jiu-Jitsu</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="team" label="Academia / equipe" error={err("team")} required>
            <Input autoComplete="organization" {...fieldA11y("team", err("team"))} {...register("team")} />
          </FormField>

          <FormField
            id="beltId"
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
                  <SelectTrigger
                    className="w-full"
                    {...fieldA11y("beltId", err("beltId"), age === null)}
                    ref={field.ref}
                  >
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
        </div>
        <p className="text-sm text-muted-foreground">
          O peso é escolhido a cada inscrição em competição e fica salvo no seu cadastro.
        </p>
      </fieldset>

      {/* Responsável legal (menores) */}
      {minor ? (
        <fieldset className="space-y-4">
          <legend className="mb-2 text-lg font-semibold">Responsável legal</legend>
          <p className="text-sm text-muted-foreground">
            O atleta é menor de idade. Informe os dados do responsável legal, que autoriza a participação.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="guardianName" label="Nome do responsável" error={err("guardianName")} required>
              <Input {...fieldA11y("guardianName", err("guardianName"))} {...register("guardianName")} />
            </FormField>
            <FormField id="guardianCpf" label="CPF do responsável" error={err("guardianCpf")} required>
              <Controller
                control={control}
                name="guardianCpf"
                render={({ field }) => (
                  <CpfInput
                    {...fieldA11y("guardianCpf", err("guardianCpf"))}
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

      {/* Termos */}
      <div className="space-y-2">
        <Controller
          control={control}
          name="acceptTerms"
          render={({ field }) => (
            <div className="flex items-start gap-3">
              <Checkbox
                {...fieldA11y("acceptTerms", err("acceptTerms"))}
                name={field.name}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                ref={field.ref}
                className="mt-0.5"
              />
              <Label htmlFor="acceptTerms" className="block leading-snug font-normal">
                Li e aceito os{" "}
                <Link href="/termos" target="_blank" className="underline underline-offset-4">
                  Termos de uso
                </Link>{" "}
                e a{" "}
                <Link href="/privacidade" target="_blank" className="underline underline-offset-4">
                  Política de privacidade
                </Link>
                {minor ? ", como responsável legal pelo atleta" : ""}.
              </Label>
            </div>
          )}
        />
        {err("acceptTerms") ? (
          <p id="acceptTerms-error" className="text-sm text-destructive">
            {err("acceptTerms")}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending ? "Enviando…" : "Concluir cadastro"}
      </Button>
    </form>
  );
}
