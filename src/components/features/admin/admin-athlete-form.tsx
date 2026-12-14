"use client";

import { useState, useTransition } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { CpfInput } from "@/components/features/forms/masked-input";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import {
  applyServerFieldErrors,
  ATHLETE_DATA_FIELDS,
  AthleteDataFields,
  type BeltOption,
} from "@/components/features/athlete/athlete-data-fields";
import {
  adminAthleteUpdateSchema,
  type AdminAthleteUpdateData,
  type AdminAthleteUpdateInput,
} from "@/lib/validation/athlete";
import { adminUpdateAthleteAction } from "@/server/actions/admin/people-actions";

const FIELDS = [...ATHLETE_DATA_FIELDS, "cpf"] as const;

/** Edição completa do atleta pelo admin, inclusive CPF. */
export function AdminAthleteForm({
  athleteId,
  defaultValues,
  belts,
}: {
  athleteId: string;
  defaultValues: AdminAthleteUpdateInput;
  belts: readonly BeltOption[];
}) {
  const fid = useFieldIds();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const methods = useForm<AdminAthleteUpdateInput, unknown, AdminAthleteUpdateData>({
    resolver: zodResolver(adminAthleteUpdateSchema),
    defaultValues,
  });
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    reset,
    formState: { errors, isDirty },
  } = methods;

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    startTransition(async () => {
      const values = getValues();
      const result = await adminUpdateAthleteAction(athleteId, values);
      if (result.ok) {
        reset(values);
        toast.success(
          result.weightCleared ? "Atleta atualizado. O peso foi limpo por incompatibilidade." : "Atleta atualizado.",
        );
        return;
      }
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, FIELDS, setError);
    });
  });

  return (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit} noValidate className="space-y-8">
        {formError ? (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}
        <AthleteDataFields
          belts={belts}
          cpfField={
            <FormField
              id={fid("cpf")}
              label="CPF"
              error={errors.cpf?.message}
              description="Alterar o CPF muda o dado usado na identificação do atleta."
              required
            >
              <Controller
                control={control}
                name="cpf"
                render={({ field }) => (
                  <CpfInput
                    {...fieldA11y(fid("cpf"), errors.cpf?.message, true)}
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
            <p className="text-xs text-muted-foreground">
              Alterações no cadastro não mudam inscrições já realizadas (elas guardam os dados da época).
            </p>
          }
        />
        <Button type="submit" disabled={pending || !isDirty}>
          {pending ? "Salvando…" : "Salvar alterações"}
        </Button>
      </form>
    </FormProvider>
  );
}
