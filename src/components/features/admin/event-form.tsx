"use client";

import { useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { applyServerFieldErrors } from "@/components/features/athlete/athlete-data-fields";
import { slugify } from "@/lib/slug";
import { eventFormSchema, type EventFormData, type EventFormInput } from "@/lib/validation/admin";
import { saveEventAction } from "@/server/actions/admin/event-actions";

const FIELDS = [
  "name",
  "slug",
  "location",
  "eventDate",
  "registrationOpensAt",
  "registrationClosesAt",
  "price",
  "offersAbsolute",
  "absolutePrice",
  "pixKey",
  "pixMerchantName",
  "pixMerchantCity",
] as const satisfies ReadonlyArray<keyof EventFormInput>;

interface EventFormProps {
  /** Nulo = criação. */
  eventId: string | null;
  defaultValues: EventFormInput;
  /** O endereço público só pode mudar enquanto o evento é rascunho. */
  slugLocked: boolean;
}

export const EMPTY_EVENT_FORM: EventFormInput = {
  name: "",
  slug: "",
  location: "",
  eventDate: "",
  registrationOpensAt: "",
  registrationClosesAt: "",
  price: "",
  offersAbsolute: false,
  absolutePrice: "",
  pixKey: "",
  pixMerchantName: "",
  pixMerchantCity: "",
};

export function EventForm({ eventId, defaultValues, slugLocked }: EventFormProps) {
  const fid = useFieldIds();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  // Na criação, o endereço acompanha o nome até ser editado manualmente.
  const slugTouched = useRef(eventId !== null);

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<EventFormInput, unknown, EventFormData>({
    resolver: zodResolver(eventFormSchema),
    defaultValues,
  });
  const offersAbsolute = useWatch({ control, name: "offersAbsolute" });

  const onSubmit = handleSubmit(() => {
    setFormError(null);
    startTransition(async () => {
      const values = getValues();
      const result = await saveEventAction(eventId, values);
      if (result.ok) {
        reset(values);
        toast.success("Evento salvo.");
        return;
      }
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, FIELDS, setError);
    });
  });

  const err = (name: (typeof FIELDS)[number]) => errors[name]?.message;
  const nameField = register("name");
  const slugField = register("slug");

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Dados do evento</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("name")} label="Nome" error={err("name")} required className="sm:col-span-2">
            <Input
              {...fieldA11y(fid("name"), err("name"))}
              {...nameField}
              onChange={(e) => {
                void nameField.onChange(e);
                if (!slugTouched.current) setValue("slug", slugify(e.target.value), { shouldDirty: true });
              }}
            />
          </FormField>

          <FormField
            id={fid("slug")}
            label="Endereço da página"
            error={err("slug")}
            description={
              slugLocked
                ? "Não pode ser alterado depois que o evento é publicado."
                : "Usado no link: /inscricao/<endereço>. Letras minúsculas, números e hífens."
            }
            required
            className="sm:col-span-2"
          >
            <Input
              {...fieldA11y(fid("slug"), err("slug"), true)}
              {...slugField}
              onChange={(e) => {
                slugTouched.current = true;
                void slugField.onChange(e);
              }}
              readOnly={slugLocked}
              disabled={slugLocked}
            />
          </FormField>

          <FormField id={fid("location")} label="Local" error={err("location")} required className="sm:col-span-2">
            <Input {...fieldA11y(fid("location"), err("location"))} {...register("location")} />
          </FormField>

          <FormField id={fid("eventDate")} label="Data e hora do evento" error={err("eventDate")} required>
            <Input type="datetime-local" {...fieldA11y(fid("eventDate"), err("eventDate"))} {...register("eventDate")} />
          </FormField>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Inscrições</legend>
        <p className="text-sm text-muted-foreground">Horários de Brasília. Após o fechamento, as inscrições se encerram automaticamente.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("registrationOpensAt")} label="Abertura" error={err("registrationOpensAt")} required>
            <Input
              type="datetime-local"
              {...fieldA11y(fid("registrationOpensAt"), err("registrationOpensAt"))}
              {...register("registrationOpensAt")}
            />
          </FormField>
          <FormField id={fid("registrationClosesAt")} label="Fechamento" error={err("registrationClosesAt")} required>
            <Input
              type="datetime-local"
              {...fieldA11y(fid("registrationClosesAt"), err("registrationClosesAt"))}
              {...register("registrationClosesAt")}
            />
          </FormField>

          <FormField id={fid("price")} label="Valor da inscrição (R$)" error={err("price")} required>
            <Input inputMode="decimal" placeholder="80,00" {...fieldA11y(fid("price"), err("price"))} {...register("price")} />
          </FormField>

          <div className="space-y-3">
            <Controller
              control={control}
              name="offersAbsolute"
              render={({ field }) => (
                <div className="flex items-center gap-3 pt-6">
                  <Switch id={fid("offersAbsolute")} checked={field.value} onCheckedChange={field.onChange} />
                  <Label htmlFor={fid("offersAbsolute")}>Oferece absoluto</Label>
                </div>
              )}
            />
          </div>

          {offersAbsolute ? (
            <FormField id={fid("absolutePrice")} label="Valor do absoluto (R$)" error={err("absolutePrice")} required>
              <Input
                inputMode="decimal"
                placeholder="40,00"
                {...fieldA11y(fid("absolutePrice"), err("absolutePrice"))}
                {...register("absolutePrice")}
              />
            </FormField>
          ) : null}
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-lg font-semibold">Recebimento via Pix</legend>
        <p className="text-sm text-muted-foreground">
          Obrigatório para publicar. Usado para gerar o QR Code de pagamento das inscrições.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id={fid("pixKey")} label="Chave Pix" error={err("pixKey")} className="sm:col-span-3">
            <Input
              autoComplete="off"
              placeholder="CPF/CNPJ, e-mail, telefone ou chave aleatória"
              {...fieldA11y(fid("pixKey"), err("pixKey"))}
              {...register("pixKey")}
            />
          </FormField>
          <FormField
            id={fid("pixMerchantName")}
            label="Nome do recebedor"
            error={err("pixMerchantName")}
            description="Até 25 caracteres."
            className="sm:col-span-2"
          >
            <Input maxLength={25} {...fieldA11y(fid("pixMerchantName"), err("pixMerchantName"), true)} {...register("pixMerchantName")} />
          </FormField>
          <FormField
            id={fid("pixMerchantCity")}
            label="Cidade do recebedor"
            error={err("pixMerchantCity")}
            description="Até 15 caracteres."
          >
            <Input maxLength={15} {...fieldA11y(fid("pixMerchantCity"), err("pixMerchantCity"), true)} {...register("pixMerchantCity")} />
          </FormField>
        </div>
      </fieldset>

      <Button type="submit" size="lg" disabled={pending || (eventId !== null && !isDirty)}>
        {pending ? "Salvando…" : eventId ? "Salvar alterações" : "Criar evento"}
      </Button>
    </form>
  );
}
