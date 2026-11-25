"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { CpfInput } from "@/components/features/forms/masked-input";
import {
  applyServerFieldErrors,
  ATHLETE_DATA_FIELDS,
  AthleteDataFields,
  type BeltOption,
} from "@/components/features/athlete/athlete-data-fields";
import { isMinorFromDateInput } from "@/components/features/athlete/athlete-age";
import {
  athleteRegistrationSchema,
  type AthleteRegistrationData,
  type AthleteRegistrationInput,
} from "@/lib/validation/athlete";
import { registerAthleteAction } from "@/server/actions/athlete-actions";

const FIELD_NAMES = [...ATHLETE_DATA_FIELDS, "cpf", "acceptTerms"] as const;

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

interface AthleteRegistrationFormProps {
  belts: readonly BeltOption[];
  /** Caminho interno para onde voltar após o cadastro (ex.: inscrição de um evento). */
  next?: string;
}

export function AthleteRegistrationForm({ belts, next }: AthleteRegistrationFormProps) {
  const fid = useFieldIds();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [cpfTaken, setCpfTaken] = useState(false);

  const methods = useForm<AthleteRegistrationInput, unknown, AthleteRegistrationData>({
    resolver: zodResolver(athleteRegistrationSchema),
    defaultValues: DEFAULT_VALUES,
  });
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = methods;
  const minor = isMinorFromDateInput(useWatch({ control, name: "birthDate" }));

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    setCpfTaken(false);
    startTransition(async () => {
      const result = await registerAthleteAction(getValues(), next);
      if (result.ok) return; // sucesso redireciona
      if (result.code === "CPF_TAKEN") setCpfTaken(true);
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, FIELD_NAMES, setError);
    });
  });

  const loginHref = next ? `${next}` : "/meus-dados";

  return (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit} noValidate className="space-y-8">
        {cpfTaken ? (
          <Alert>
            <AlertTitle>Este CPF já possui cadastro</AlertTitle>
            <AlertDescription>
              <p>
                Já tem cadastro?{" "}
                <Link href={loginHref} className="font-medium text-foreground underline underline-offset-4">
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

        <AthleteDataFields
          belts={belts}
          cpfField={
            <FormField id={fid("cpf")} label="CPF" error={errors.cpf?.message} required>
              <Controller
                control={control}
                name="cpf"
                render={({ field }) => (
                  <CpfInput
                    {...fieldA11y(fid("cpf"), errors.cpf?.message)}
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  />
                )}
              />
            </FormField>
          }
          jiuJitsuNote={
            <p className="text-sm text-muted-foreground">
              O peso é escolhido a cada inscrição em competição e fica salvo no seu cadastro.
            </p>
          }
        />

        <div className="space-y-2">
          <Controller
            control={control}
            name="acceptTerms"
            render={({ field }) => (
              <div className="flex items-start gap-3">
                <Checkbox
                  {...fieldA11y(fid("acceptTerms"), errors.acceptTerms?.message)}
                  name={field.name}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  ref={field.ref}
                  className="mt-0.5"
                />
                <Label htmlFor={fid("acceptTerms")} className="block leading-snug font-normal">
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
          {errors.acceptTerms?.message ? (
            <p id={fid("acceptTerms-error")} className="text-sm text-destructive">
              {errors.acceptTerms.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
          {pending ? "Enviando…" : next ? "Cadastrar e continuar inscrição" : "Concluir cadastro"}
        </Button>
      </form>
    </FormProvider>
  );
}
