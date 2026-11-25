"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import {
  applyServerFieldErrors,
  ATHLETE_DATA_FIELDS,
  AthleteDataFields,
  ReadonlyCpfField,
  type BeltOption,
} from "@/components/features/athlete/athlete-data-fields";
import { parseDateInput } from "@/components/features/athlete/athlete-age";
import { BRAZILIAN_STATES } from "@/lib/brazil";
import { formatCurrencyFromCents, formatDateOnly } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import {
  eventRegistrationSchema,
  type EventRegistrationData,
  type EventRegistrationInput,
} from "@/lib/validation/athlete";
import type { EventWeightStructure } from "@/server/services/athlete-service";
import { calculateRegistrationAmount, resolveRegistrationCategory } from "@/server/services/registration-service";
import { createRegistrationAction } from "@/server/actions/registration-actions";

export interface RegistrationFormEvent {
  slug: string;
  name: string;
  priceCents: number;
  offersAbsolute: boolean;
  absolutePriceCents: number | null;
  structure: EventWeightStructure;
}

interface EventRegistrationFormProps {
  event: RegistrationFormEvent;
  maskedCpf: string;
  defaultValues: EventRegistrationInput;
  belts: readonly BeltOption[];
}

const FIELD_NAMES = [...ATHLETE_DATA_FIELDS, "weightClassId", "absolute"] as const;
const SEX_LABEL = { MASCULINO: "Masculino", FEMININO: "Feminino" } as const;

export function EventRegistrationForm({ event, maskedCpf, defaultValues, belts }: EventRegistrationFormProps) {
  const fid = useFieldIds();
  const [step, setStep] = useState<"form" | "review">("form");
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const methods = useForm<EventRegistrationInput, unknown, EventRegistrationData>({
    resolver: zodResolver(eventRegistrationSchema),
    defaultValues,
  });
  const {
    control,
    handleSubmit,
    getValues,
    setError,
    setValue,
    formState: { errors },
  } = methods;

  const [birthDate, sex, weightClassId, absolute] = useWatch({
    control,
    name: ["birthDate", "sex", "weightClassId", "absolute"],
  });

  // Regra 1 e 2: categoria pelo ano de nascimento; pesos compatíveis com sexo + categoria.
  const category = useMemo(() => {
    const date = parseDateInput(birthDate);
    if (!date || (sex !== "MASCULINO" && sex !== "FEMININO")) return null;
    return resolveRegistrationCategory(event.structure, date, sex);
  }, [birthDate, sex, event.structure]);

  // Se a categoria/sexo mudar e o peso escolhido deixar de valer, limpa a escolha.
  useEffect(() => {
    if (weightClassId && category && !category.weightClasses.some((w) => w.id === weightClassId)) {
      setValue("weightClassId", "");
    }
  }, [category, weightClassId, setValue]);

  const total = calculateRegistrationAmount(event, absolute);

  const goToReview = handleSubmit(() => {
    setFormError(null);
    if (!category?.ageCategory) {
      setFormError("Não há categoria de idade para este atleta neste evento. Fale com a organização.");
      return;
    }
    setStep("review");
    window.scrollTo({ top: 0 });
  });

  const confirm = () => {
    setFormError(null);
    startTransition(async () => {
      const result = await createRegistrationAction(event.slug, getValues());
      if (result.ok) return; // sucesso redireciona para a confirmação
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, FIELD_NAMES, setError);
      // Erros de campo exigem correção no formulário; erros gerais ficam na revisão.
      if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) setStep("form");
    });
  };

  if (step === "review") {
    const values = getValues();
    const beltName = belts.find((b) => b.id === values.beltId)?.name ?? "—";
    const weightName = category?.weightClasses.find((w) => w.id === values.weightClassId)?.name ?? "—";
    const stateName = BRAZILIAN_STATES.find((s) => s.uf === values.state)?.uf ?? values.state;
    const birth = parseDateInput(values.birthDate);
    const sexLabel = values.sex === "MASCULINO" || values.sex === "FEMININO" ? SEX_LABEL[values.sex] : "—";

    const rows = [
      { label: "Nome", value: values.fullName },
      { label: "CPF", value: maskedCpf },
      { label: "Nascimento", value: birth ? formatDateOnly(birth) : "—" },
      { label: "Sexo", value: sexLabel },
      { label: "Academia / equipe", value: values.team },
      { label: "Faixa", value: beltName },
      { label: "Categoria", value: category?.ageCategory?.name ?? "—" },
      { label: "Peso", value: weightName },
      ...(event.offersAbsolute ? [{ label: "Absoluto", value: values.absolute ? "Sim" : "Não" }] : []),
      { label: "E-mail", value: values.email },
      { label: "Telefone", value: formatPhone(values.phone) },
      { label: "Cidade / UF", value: `${values.city} / ${stateName}` },
    ];

    return (
      <section aria-labelledby="review-title" className="space-y-6">
        <div className="space-y-1">
          <h2 id={fid("review-title")} className="text-xl font-semibold">
            Revise sua inscrição
          </h2>
          <p className="text-sm text-muted-foreground">Confira os dados antes de confirmar.</p>
        </div>

        {formError ? (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        <dl className="grid gap-x-6 gap-y-3 rounded-lg border p-4 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className="truncate text-sm font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
          <span className="text-sm">Total a pagar</span>
          <span className="text-lg font-semibold tabular-nums">{formatCurrencyFromCents(total)}</span>
        </div>

        <p className="text-xs text-muted-foreground">
          Ao confirmar, seus dados de cadastro serão atualizados com as informações acima e a inscrição ficará pendente
          até a confirmação do pagamento.
        </p>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button type="button" variant="outline" size="lg" onClick={() => setStep("form")} disabled={pending}>
            Voltar e editar
          </Button>
          <Button type="button" size="lg" onClick={confirm} disabled={pending}>
            {pending ? "Confirmando…" : "Confirmar inscrição"}
          </Button>
        </div>
      </section>
    );
  }

  const weightError = errors.weightClassId?.message;

  return (
    <FormProvider {...methods}>
      <form onSubmit={goToReview} noValidate className="space-y-8">
        {formError ? (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        <AthleteDataFields
          belts={belts}
          cpfField={<ReadonlyCpfField maskedCpf={maskedCpf} />}
          jiuJitsuExtra={
            <>
              <div className="space-y-2">
                <p className="text-sm font-medium">Categoria de idade</p>
                <p className="text-sm" aria-live="polite">
                  {category?.ageCategory?.name ??
                    (category ? "Sem categoria para esta idade — fale com a organização." : "Informe nascimento e sexo.")}
                </p>
                <p className="text-xs text-muted-foreground">Calculada pelo ano de nascimento.</p>
              </div>

              <FormField id={fid("weightClassId")} label="Peso" error={weightError} required>
                <Controller
                  control={control}
                  name="weightClassId"
                  render={({ field }) => (
                    <Select
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!category || category.weightClasses.length === 0}
                    >
                      <SelectTrigger className="w-full" {...fieldA11y(fid("weightClassId"), weightError)} ref={field.ref}>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {(category?.weightClasses ?? []).map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>

              {event.offersAbsolute ? (
                <div className="space-y-2 sm:col-span-2">
                  <Controller
                    control={control}
                    name="absolute"
                    render={({ field }) => (
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={fid("absolute")}
                          name={field.name}
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                          ref={field.ref}
                          className="mt-0.5"
                        />
                        <Label htmlFor={fid("absolute")} className="block leading-snug font-normal">
                          Quero me inscrever também no <strong>absoluto</strong> (+{" "}
                          {formatCurrencyFromCents(event.absolutePriceCents ?? 0)})
                        </Label>
                      </div>
                    )}
                  />
                  {errors.absolute?.message ? (
                    <p className="text-sm text-destructive">{errors.absolute.message}</p>
                  ) : null}
                </div>
              ) : null}
            </>
          }
        />

        <Separator />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            Total: <span className="text-lg font-semibold tabular-nums">{formatCurrencyFromCents(total)}</span>
          </p>
          <Button type="submit" size="lg">
            Revisar inscrição
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
