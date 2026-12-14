"use client";

import { useState, useTransition } from "react";
import { CopyIcon, PencilIcon, PlusIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/features/common/empty-state";
import { ActionButton } from "@/components/features/admin/action-button";
import { FormDialog } from "@/components/features/admin/form-dialog";
import { AgeCategoryForm, GenerateWeightsForm, WeightClassForm } from "@/components/features/admin/category-forms";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import {
  copyStructureAction,
  deleteAgeCategoryAction,
  deleteWeightClassAction,
  generateWeightClassesAction,
  saveAgeCategoryAction,
  saveWeightClassAction,
} from "@/server/actions/admin/category-actions";
import type { AdminAgeCategory, AdminWeightClass } from "@/server/repositories/category-admin-repository";

type Sex = "MASCULINO" | "FEMININO";
const SEXES: ReadonlyArray<{ value: Sex; label: string }> = [
  { value: "MASCULINO", label: "Masculino" },
  { value: "FEMININO", label: "Feminino" },
];

const kgInput = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

interface EventStructureEditorProps {
  eventId: string;
  categories: readonly AdminAgeCategory[];
  copySources: ReadonlyArray<{ id: string; label: string }>;
}

export function EventStructureEditor({ eventId, categories, copySources }: EventStructureEditorProps) {
  const nextOrder = (categories.at(-1)?.displayOrder ?? 0) + 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <FormDialog
          title="Nova categoria de idade"
          trigger={
            <Button>
              <PlusIcon data-icon="inline-start" />
              Nova categoria de idade
            </Button>
          }
        >
          {(close) => (
            <AgeCategoryForm
              defaultValues={{ name: "", minAge: "", maxAge: "", displayOrder: String(nextOrder) }}
              save={(values) => saveAgeCategoryAction(eventId, null, values)}
              onDone={close}
            />
          )}
        </FormDialog>
      </div>

      {categories.length === 0 ? (
        <>
          <EmptyState
            title="Nenhuma categoria de idade"
            description="Crie as categorias manualmente ou copie a estrutura de um evento anterior."
          />
          {copySources.length > 0 ? <CopyStructure eventId={eventId} sources={copySources} /> : null}
        </>
      ) : (
        categories.map((category) => <AgeCategoryCard key={category.id} eventId={eventId} category={category} />)
      )}
    </div>
  );
}

function CopyStructure({ eventId, sources }: { eventId: string; sources: EventStructureEditorProps["copySources"] }) {
  const fid = useFieldIds();
  const [sourceId, setSourceId] = useState<string>("");
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Copiar de outro evento</CardTitle>
        <CardDescription>Copia todas as categorias de idade e faixas de peso. Depois você pode ajustar.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor={fid("source")}>Evento de origem</Label>
          <Select value={sourceId} onValueChange={setSourceId}>
            <SelectTrigger id={fid("source")} className="w-full">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {sources.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          type="button"
          disabled={!sourceId || pending}
          onClick={() =>
            startTransition(async () => {
              const result = await copyStructureAction(eventId, sourceId);
              if (result.ok) toast.success("Estrutura copiada.");
              else toast.error(result.error ?? "Não foi possível copiar.");
            })
          }
        >
          <CopyIcon data-icon="inline-start" />
          {pending ? "Copiando…" : "Copiar estrutura"}
        </Button>
      </CardContent>
    </Card>
  );
}

function AgeCategoryCard({ eventId, category }: { eventId: string; category: AdminAgeCategory }) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2">
            {category.name}
            {category.inUse ? <Badge variant="secondary">com inscritos</Badge> : null}
          </CardTitle>
          <CardDescription>
            {category.minAge} a {category.maxAge} anos · ordem {category.displayOrder}
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <FormDialog
            title="Editar categoria de idade"
            description={category.inUse ? "Há inscritos: inscrições já feitas mantêm os dados da época." : undefined}
            trigger={
              <Button variant="outline" size="sm">
                <PencilIcon data-icon="inline-start" />
                Editar
              </Button>
            }
          >
            {(close) => (
              <AgeCategoryForm
                defaultValues={{
                  name: category.name,
                  minAge: String(category.minAge),
                  maxAge: String(category.maxAge),
                  displayOrder: String(category.displayOrder),
                }}
                save={(values) => saveAgeCategoryAction(eventId, category.id, values)}
                onDone={close}
              />
            )}
          </FormDialog>
          {!category.inUse ? (
            <ActionButton
              action={deleteAgeCategoryAction.bind(null, eventId, category.id)}
              variant="ghost"
              size="sm"
              successMessage="Categoria excluída."
              confirm={{
                title: `Excluir “${category.name}”?`,
                description: "As faixas de peso desta categoria também serão excluídas.",
                confirmLabel: "Excluir",
              }}
            >
              <Trash2Icon data-icon="inline-start" />
              Excluir
            </ActionButton>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        {SEXES.map((sex) => (
          <WeightClassList
            key={sex.value}
            eventId={eventId}
            ageCategoryId={category.id}
            sex={sex.value}
            label={sex.label}
            classes={category.weightClasses.filter((w) => w.sex === sex.value)}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function WeightClassList({
  eventId,
  ageCategoryId,
  sex,
  label,
  classes,
}: {
  eventId: string;
  ageCategoryId: string;
  sex: Sex;
  label: string;
  classes: readonly AdminWeightClass[];
}) {
  const nextOrder = (classes.at(-1)?.displayOrder ?? 0) + 1;
  const anyInUse = classes.some((w) => w.inUse);

  return (
    <section aria-label={`Pesos ${label}`} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {label} <span className="font-normal text-muted-foreground">({classes.length})</span>
        </h3>
        <div className="flex gap-1">
          {!anyInUse ? (
            <FormDialog
              title={`Gerar pesos — ${label}`}
              trigger={
                <Button variant="ghost" size="sm">
                  <SparklesIcon data-icon="inline-start" />
                  Gerar
                </Button>
              }
            >
              {(close) => (
                <GenerateWeightsForm
                  hasExisting={classes.length > 0}
                  generate={(values) => generateWeightClassesAction(eventId, ageCategoryId, sex, values)}
                  onDone={close}
                />
              )}
            </FormDialog>
          ) : null}
          <FormDialog
            title={`Nova faixa de peso — ${label}`}
            trigger={
              <Button variant="ghost" size="sm">
                <PlusIcon data-icon="inline-start" />
                Adicionar
              </Button>
            }
          >
            {(close) => (
              <WeightClassForm
                defaultValues={{ name: "", minKg: "", maxKg: "", displayOrder: String(nextOrder) }}
                save={(values) => saveWeightClassAction(eventId, ageCategoryId, sex, null, values)}
                onDone={close}
              />
            )}
          </FormDialog>
        </div>
      </div>

      {classes.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
          Nenhuma faixa de peso.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {classes.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">
                {w.name}
                {w.inUse ? <span className="ml-2 text-xs text-muted-foreground">(com inscritos)</span> : null}
              </span>
              <span className="flex shrink-0 gap-1">
                <FormDialog
                  title="Editar faixa de peso"
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${w.name}`}>
                      <PencilIcon />
                    </Button>
                  }
                >
                  {(close) => (
                    <WeightClassForm
                      defaultValues={{
                        name: w.name,
                        minKg: kgInput(w.minKg),
                        maxKg: kgInput(w.maxKg),
                        displayOrder: String(w.displayOrder),
                      }}
                      save={(values) => saveWeightClassAction(eventId, ageCategoryId, sex, w.id, values)}
                      onDone={close}
                    />
                  )}
                </FormDialog>
                {!w.inUse ? (
                  <ActionButton
                    action={deleteWeightClassAction.bind(null, eventId, w.id)}
                    variant="ghost"
                    size="icon-sm"
                    successMessage="Faixa de peso excluída."
                    confirm={{ title: `Excluir “${w.name}”?`, description: "Esta ação não pode ser desfeita.", confirmLabel: "Excluir" }}
                  >
                    <Trash2Icon aria-label={`Excluir ${w.name}`} />
                  </ActionButton>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
