"use client";

import { useState, useTransition } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import {
  applyServerFieldErrors,
  ATHLETE_DATA_FIELDS,
  AthleteDataFields,
  ReadonlyCpfField,
  type BeltOption,
} from "@/components/features/athlete/athlete-data-fields";
import {
  athleteProfileUpdateSchema,
  type AthleteProfileUpdateData,
  type AthleteProfileUpdateInput,
} from "@/lib/validation/athlete";
import { updateProfileAction } from "@/server/actions/athlete-actions";

interface AthleteProfileFormProps {
  maskedCpf: string;
  defaultValues: AthleteProfileUpdateInput;
  belts: readonly BeltOption[];
  /** Faixas de peso compatíveis (para os dados atuais); null = atleta ainda sem peso. */
  weightOptions: { eventName: string; options: Array<{ id: string; name: string }> } | null;
}

const FIELD_NAMES = [...ATHLETE_DATA_FIELDS, "weightClassId"] as const;

/** Edição de todos os dados do atleta, exceto CPF ("Meus dados"). */
export function AthleteProfileForm({ maskedCpf, defaultValues, belts, weightOptions }: AthleteProfileFormProps) {
  const fid = useFieldIds();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const methods = useForm<AthleteProfileUpdateInput, unknown, AthleteProfileUpdateData>({
    resolver: zodResolver(athleteProfileUpdateSchema),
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

  // As opções de peso valem para o sexo/nascimento atuais. Se mudarem, o peso é redefinido.
  const sex = useWatch({ control, name: "sex" });
  const birthDate = useWatch({ control, name: "birthDate" });
  const weightEditable =
    weightOptions !== null && sex === defaultValues.sex && birthDate === defaultValues.birthDate;

  const onSubmit = handleSubmit(() => {
    setMessage(null);
    startTransition(async () => {
      const values = getValues();
      const result = await updateProfileAction({
        ...values,
        weightClassId: weightEditable ? values.weightClassId : null,
      });
      if (result.ok) {
        reset(values);
        setMessage({
          type: "success",
          text: result.weightCleared
            ? "Dados atualizados. Como sexo/idade mudaram, o peso será escolhido na próxima inscrição."
            : "Dados atualizados.",
        });
        return;
      }
      if (result.error) setMessage({ type: "error", text: result.error });
      applyServerFieldErrors(result.fieldErrors, FIELD_NAMES, setError);
    });
  });

  const weightError = errors.weightClassId?.message;

  return (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit} noValidate className="space-y-8">
        {message ? (
          <Alert variant={message.type === "error" ? "destructive" : "default"} role="status">
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        ) : null}

        <AthleteDataFields
          belts={belts}
          cpfField={<ReadonlyCpfField maskedCpf={maskedCpf} />}
          jiuJitsuExtra={
            weightEditable ? (
              <FormField
                id={fid("weightClassId")}
                label="Peso"
                error={weightError}
                description={`Faixas de peso de ${weightOptions.eventName}.`}
              >
                <Controller
                  control={control}
                  name="weightClassId"
                  render={({ field }) => (
                    <Select name={field.name} value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger className="w-full" {...fieldA11y(fid("weightClassId"), weightError, true)} ref={field.ref}>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {weightOptions.options.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium">Peso</p>
                <p className="text-sm text-muted-foreground">
                  {weightOptions === null
                    ? "Será definido na sua primeira inscrição em competição."
                    : "Com a alteração de sexo/data de nascimento, o peso será escolhido na próxima inscrição."}
                </p>
              </div>
            )
          }
          jiuJitsuNote={
            <p className="text-xs text-muted-foreground">
              Alterações aqui não mudam inscrições já realizadas. Para corrigir uma inscrição, fale com a organização.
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
