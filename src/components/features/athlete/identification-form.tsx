"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { CpfInput } from "@/components/features/forms/masked-input";
import { todayDateInput } from "@/components/features/athlete/athlete-age";
import { athleteIdentificationSchema } from "@/lib/validation/athlete";
import { identifyAthleteAction } from "@/server/actions/athlete-actions";

type FormInput = z.input<typeof athleteIdentificationSchema>;
type FormOutput = z.output<typeof athleteIdentificationSchema>;

interface IdentificationFormProps {
  /** Para onde ir após identificar (caminho interno). */
  redirectTo: string;
  description?: string;
  /** Link de cadastro (ex.: com `?next=` para voltar à inscrição). */
  registerHref?: string;
}

/**
 * Identificação do atleta por CPF + data de nascimento.
 * Reutilizada em Meus dados, Inscrição e Pagamento.
 */
export function IdentificationForm({
  redirectTo,
  description = "Informe seu CPF e sua data de nascimento para continuar.",
  registerHref = "/cadastro",
}: IdentificationFormProps) {
  const fid = useFieldIds();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(athleteIdentificationSchema),
    defaultValues: { cpf: "", birthDate: "" },
  });

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    startTransition(async () => {
      const result = await identifyAthleteAction(getValues(), redirectTo);
      // Em caso de sucesso a action redireciona; aqui só chegam erros.
      if (result.ok) return;
      if (result.error) setFormError(result.error);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field === "cpf" || field === "birthDate") setError(field, { message });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto w-full max-w-sm space-y-4">
      <p className="text-sm text-muted-foreground">{description}</p>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <FormField id={fid("identify-cpf")} label="CPF" error={errors.cpf?.message} required>
        <Controller
          control={control}
          name="cpf"
          render={({ field }) => (
            <CpfInput
              {...fieldA11y(fid("identify-cpf"), errors.cpf?.message)}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
            />
          )}
        />
      </FormField>

      <FormField id={fid("identify-birthDate")} label="Data de nascimento" error={errors.birthDate?.message} required>
        <Input
          type="date"
          max={todayDateInput()}
          {...fieldA11y(fid("identify-birthDate"), errors.birthDate?.message)}
          {...register("birthDate")}
        />
      </FormField>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Verificando…" : "Continuar"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem cadastro?{" "}
        <Link href={registerHref} className="font-medium text-foreground underline underline-offset-4">
          Cadastre-se
        </Link>
      </p>
    </form>
  );
}
