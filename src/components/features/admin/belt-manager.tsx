"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PencilIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { applyServerFieldErrors } from "@/components/features/athlete/athlete-data-fields";
import { FormDialog } from "@/components/features/admin/form-dialog";
import { beltFormSchema, type BeltFormData, type BeltFormInput } from "@/lib/validation/admin";
import { saveBeltAction } from "@/server/actions/admin/category-actions";
import type { AdminBelt } from "@/server/repositories/category-admin-repository";

const AUDIENCE_LABEL = { INFANTIL: "Infantil (até 15 anos)", ADULTO: "Adulto (16+ anos)", AMBOS: "Todas as idades" } as const;
const FIELDS = ["name", "audience", "displayOrder", "active"] as const;

function BeltForm({ id, defaultValues, onDone }: { id: string | null; defaultValues: BeltFormInput; onDone: () => void }) {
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
  } = useForm<BeltFormInput, unknown, BeltFormData>({ resolver: zodResolver(beltFormSchema), defaultValues });

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    startTransition(async () => {
      const result = await saveBeltAction(id, getValues());
      if (result.ok) {
        toast.success("Faixa salva.");
        onDone();
        return;
      }
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, FIELDS, setError);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormField id={fid("name")} label="Nome" error={errors.name?.message} required>
        <Input {...fieldA11y(fid("name"), errors.name?.message)} {...register("name")} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id={fid("audience")} label="Público" error={errors.audience?.message} required>
          <Controller
            control={control}
            name="audience"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-full" {...fieldA11y(fid("audience"), errors.audience?.message)}>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(AUDIENCE_LABEL) as Array<keyof typeof AUDIENCE_LABEL>).map((key) => (
                    <SelectItem key={key} value={key}>
                      {AUDIENCE_LABEL[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <FormField id={fid("displayOrder")} label="Ordem" error={errors.displayOrder?.message} required>
          <Input
            type="number"
            inputMode="numeric"
            {...fieldA11y(fid("displayOrder"), errors.displayOrder?.message)}
            {...register("displayOrder")}
          />
        </FormField>
      </div>
      <Controller
        control={control}
        name="active"
        render={({ field }) => (
          <div className="flex items-center gap-3">
            <Switch id={fid("active")} checked={field.value} onCheckedChange={field.onChange} />
            <Label htmlFor={fid("active")}>Ativa (aparece nos formulários)</Label>
          </div>
        )}
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}

export function BeltManager({ belts }: { belts: readonly AdminBelt[] }) {
  const nextOrder = (belts.at(-1)?.displayOrder ?? 0) + 1;
  return (
    <div className="space-y-4">
      <FormDialog
        title="Nova faixa"
        trigger={
          <Button>
            <PlusIcon data-icon="inline-start" />
            Nova faixa
          </Button>
        }
      >
        {(close) => (
          <BeltForm
            id={null}
            defaultValues={{ name: "", audience: "INFANTIL", displayOrder: String(nextOrder), active: true }}
            onDone={close}
          />
        )}
      </FormDialog>

      <ul className="divide-y rounded-lg border">
        {belts.map((belt) => (
          <li key={belt.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                <span className="text-xs tabular-nums text-muted-foreground">#{belt.displayOrder}</span>
                {belt.name}
                {!belt.active ? <Badge variant="secondary">inativa</Badge> : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {AUDIENCE_LABEL[belt.audience]} · {belt._count.athletes} atletas
              </p>
            </div>
            <FormDialog
              title={`Editar faixa ${belt.name}`}
              description="Faixas em uso não podem ser excluídas; desative-as para escondê-las dos formulários."
              trigger={
                <Button variant="outline" size="sm">
                  <PencilIcon data-icon="inline-start" />
                  Editar
                </Button>
              }
            >
              {(close) => (
                <BeltForm
                  id={belt.id}
                  defaultValues={{
                    name: belt.name,
                    audience: belt.audience,
                    displayOrder: String(belt.displayOrder),
                    active: belt.active,
                  }}
                  onDone={close}
                />
              )}
            </FormDialog>
          </li>
        ))}
      </ul>
    </div>
  );
}
