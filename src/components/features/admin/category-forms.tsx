"use client";

import { useState, useTransition } from "react";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { applyServerFieldErrors } from "@/components/features/athlete/athlete-data-fields";
import {
  ageCategoryFormSchema,
  weightClassFormSchema,
  weightLimitsSchema,
  type AgeCategoryFormData,
  type AgeCategoryFormInput,
  type WeightClassFormData,
  type WeightClassFormInput,
} from "@/lib/validation/admin";
import type { ActionResult } from "@/server/actions/action-result";

/** Envia o formulário para a action e trata o resultado (toast, erros por campo, fechar). */
function useSubmit<T extends FieldValues>(
  fields: readonly Path<T>[],
  setError: UseFormSetError<T>,
  onDone: () => void,
  successMessage: string,
) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const submit = (call: () => Promise<ActionResult>) => {
    setFormError(null);
    startTransition(async () => {
      const result = await call();
      if (result.ok) {
        toast.success(successMessage);
        onDone();
        return;
      }
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, fields, setError);
    });
  };
  return { pending, formError, submit };
}

function FormErrorAlert({ message }: { message: string | null }) {
  return message ? (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null;
}

// -----------------------------------------------------------------------------
// Categoria de idade
// -----------------------------------------------------------------------------

const AGE_FIELDS = ["name", "minAge", "maxAge", "displayOrder"] as const;

export function AgeCategoryForm({
  defaultValues,
  save,
  onDone,
}: {
  defaultValues: AgeCategoryFormInput;
  save: (values: AgeCategoryFormInput) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const fid = useFieldIds();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<AgeCategoryFormInput, unknown, AgeCategoryFormData>({
    resolver: zodResolver(ageCategoryFormSchema),
    defaultValues,
  });
  const { pending, formError, submit } = useSubmit(AGE_FIELDS, setError, onDone, "Categoria salva.");
  const err = (n: (typeof AGE_FIELDS)[number]) => errors[n]?.message;

  return (
    <form onSubmit={handleSubmit(() => submit(() => save(getValues())))} noValidate className="space-y-4">
      <FormErrorAlert message={formError} />
      <FormField id={fid("name")} label="Nome" error={err("name")} description="Ex.: Mirim (6/7 anos)" required>
        <Input {...fieldA11y(fid("name"), err("name"), true)} {...register("name")} />
      </FormField>
      <div className="grid grid-cols-3 gap-3">
        <FormField id={fid("minAge")} label="Idade mín." error={err("minAge")} required>
          <Input type="number" inputMode="numeric" {...fieldA11y(fid("minAge"), err("minAge"))} {...register("minAge")} />
        </FormField>
        <FormField id={fid("maxAge")} label="Idade máx." error={err("maxAge")} required>
          <Input type="number" inputMode="numeric" {...fieldA11y(fid("maxAge"), err("maxAge"))} {...register("maxAge")} />
        </FormField>
        <FormField id={fid("displayOrder")} label="Ordem" error={err("displayOrder")} required>
          <Input
            type="number"
            inputMode="numeric"
            {...fieldA11y(fid("displayOrder"), err("displayOrder"))}
            {...register("displayOrder")}
          />
        </FormField>
      </div>
      <p className="text-xs text-muted-foreground">
        A idade considerada é: ano do evento − ano de nascimento (padrão das federações).
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Faixa de peso
// -----------------------------------------------------------------------------

const WEIGHT_FIELDS = ["name", "minKg", "maxKg", "displayOrder"] as const;

export function WeightClassForm({
  defaultValues,
  save,
  onDone,
}: {
  defaultValues: WeightClassFormInput;
  save: (values: WeightClassFormInput) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const fid = useFieldIds();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<WeightClassFormInput, unknown, WeightClassFormData>({
    resolver: zodResolver(weightClassFormSchema),
    defaultValues,
  });
  const { pending, formError, submit } = useSubmit(WEIGHT_FIELDS, setError, onDone, "Faixa de peso salva.");
  const err = (n: (typeof WEIGHT_FIELDS)[number]) => errors[n]?.message;

  return (
    <form onSubmit={handleSubmit(() => submit(() => save(getValues())))} noValidate className="space-y-4">
      <FormErrorAlert message={formError} />
      <FormField id={fid("name")} label="Nome" error={err("name")} description="Ex.: Até 21kg" required>
        <Input {...fieldA11y(fid("name"), err("name"), true)} {...register("name")} />
      </FormField>
      <div className="grid grid-cols-3 gap-3">
        <FormField id={fid("minKg")} label="Acima de (kg)" error={err("minKg")}>
          <Input inputMode="decimal" placeholder="—" {...fieldA11y(fid("minKg"), err("minKg"))} {...register("minKg")} />
        </FormField>
        <FormField id={fid("maxKg")} label="Até (kg)" error={err("maxKg")}>
          <Input inputMode="decimal" placeholder="—" {...fieldA11y(fid("maxKg"), err("maxKg"))} {...register("maxKg")} />
        </FormField>
        <FormField id={fid("displayOrder")} label="Ordem" error={err("displayOrder")} required>
          <Input
            type="number"
            inputMode="numeric"
            {...fieldA11y(fid("displayOrder"), err("displayOrder"))}
            {...register("displayOrder")}
          />
        </FormField>
      </div>
      <p className="text-xs text-muted-foreground">Deixe em branco para “sem limite” (ex.: a última faixa, “Acima de…”).</p>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Geração rápida de faixas de peso
// -----------------------------------------------------------------------------

export function GenerateWeightsForm({
  generate,
  hasExisting,
  onDone,
}: {
  generate: (values: { limits: string }) => Promise<ActionResult>;
  hasExisting: boolean;
  onDone: () => void;
}) {
  const fid = useFieldIds();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<z.input<typeof weightLimitsSchema>, unknown, z.output<typeof weightLimitsSchema>>({
    resolver: zodResolver(weightLimitsSchema),
    defaultValues: { limits: "" },
  });
  const { pending, formError, submit } = useSubmit(["limits"] as const, setError, onDone, "Faixas de peso geradas.");

  return (
    <form onSubmit={handleSubmit(() => submit(() => generate(getValues())))} noValidate className="space-y-4">
      <FormErrorAlert message={formError} />
      <FormField
        id={fid("limits")}
        label="Limites de peso (kg)"
        error={errors.limits?.message}
        description="Ex.: 18, 21, 24, 27, 30 → Até 18kg, 18,1kg a 21kg… e Acima de 30kg."
        required
      >
        <Input placeholder="18, 21, 24, 27, 30" {...fieldA11y(fid("limits"), errors.limits?.message, true)} {...register("limits")} />
      </FormField>
      {hasExisting ? (
        <Alert>
          <AlertDescription>As faixas atuais deste sexo serão substituídas.</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Gerando…" : "Gerar faixas"}
      </Button>
    </form>
  );
}
