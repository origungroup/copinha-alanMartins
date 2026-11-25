"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import type { BeltOption } from "@/components/features/athlete/athlete-registration-form";
import {
  athleteSelfUpdateSchema,
  type AthleteSelfUpdateData,
  type AthleteSelfUpdateInput,
} from "@/lib/validation/athlete";
import { filterBeltsForAge } from "@/server/services/belt-rules";
import { updateOwnDataAction } from "@/server/actions/athlete-actions";

interface OwnDataFormProps {
  defaultValues: AthleteSelfUpdateInput;
  /** Idade exata do atleta (filtra as faixas permitidas). */
  age: number;
  belts: readonly BeltOption[];
  /** Faixas de peso compatíveis; null = atleta ainda sem peso definido. */
  weightOptions: { eventName: string; options: Array<{ id: string; name: string }> } | null;
}

type EditableField = "fullName" | "beltId" | "weightClassId";
const EDITABLE: readonly string[] = ["fullName", "beltId", "weightClassId"];

export function OwnDataForm({ defaultValues, age, belts, weightOptions }: OwnDataFormProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const availableBelts = filterBeltsForAge(belts, age);

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<AthleteSelfUpdateInput, unknown, AthleteSelfUpdateData>({
    resolver: zodResolver(athleteSelfUpdateSchema),
    defaultValues,
  });

  const onSubmit = handleSubmit(() => {
    setMessage(null);
    startTransition(async () => {
      const values = getValues();
      const result = await updateOwnDataAction(values);
      if (result.ok) {
        reset(values);
        setMessage({ type: "success", text: "Dados atualizados." });
        return;
      }
      if (result.error) setMessage({ type: "error", text: result.error });
      for (const [field, text] of Object.entries(result.fieldErrors ?? {})) {
        if (EDITABLE.includes(field)) setError(field as EditableField, { message: text });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {message ? (
        <Alert variant={message.type === "error" ? "destructive" : "default"} role="status">
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      ) : null}

      <FormField id="own-fullName" label="Nome completo" error={errors.fullName?.message} required>
        <Input autoComplete="name" {...fieldA11y("own-fullName", errors.fullName?.message)} {...register("fullName")} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="own-beltId" label="Faixa" error={errors.beltId?.message} required>
          <Controller
            control={control}
            name="beltId"
            render={({ field }) => (
              <Select name={field.name} value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-full" {...fieldA11y("own-beltId", errors.beltId?.message)} ref={field.ref}>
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

        {weightOptions ? (
          <FormField
            id="own-weightClassId"
            label="Peso"
            error={errors.weightClassId?.message}
            description={`Faixas de peso de ${weightOptions.eventName}.`}
          >
            <Controller
              control={control}
              name="weightClassId"
              render={({ field }) => (
                <Select name={field.name} value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger
                    className="w-full"
                    {...fieldA11y("own-weightClassId", errors.weightClassId?.message, true)}
                    ref={field.ref}
                  >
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
            <p className="text-sm text-muted-foreground">Será definido na sua primeira inscrição em competição.</p>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Alterações aqui não mudam inscrições já realizadas. Para corrigir uma inscrição, fale com a organização.
      </p>

      <Button type="submit" disabled={pending || !isDirty}>
        {pending ? "Salvando…" : "Salvar alterações"}
      </Button>
    </form>
  );
}
