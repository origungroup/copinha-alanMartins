"use client";

import { useState, useTransition } from "react";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRoundIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, fieldA11y } from "@/components/features/forms/form-field";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { applyServerFieldErrors } from "@/components/features/athlete/athlete-data-fields";
import { ActionButton } from "@/components/features/admin/action-button";
import { FormDialog } from "@/components/features/admin/form-dialog";
import { formatDateTime } from "@/lib/format";
import { adminPasswordResetSchema, adminUserCreateSchema } from "@/lib/validation/admin";
import {
  createAdminUserAction,
  resetAdminPasswordAction,
  setAdminUserActiveAction,
} from "@/server/actions/admin/people-actions";
import type { ActionResult } from "@/server/actions/action-result";
import type { AdminUserListItem } from "@/server/repositories/admin-user-repository";

function useActionSubmit<T extends FieldValues>(fields: readonly Path<T>[], setError: UseFormSetError<T>) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const submit = (call: () => Promise<ActionResult>, success: string, onDone: () => void) => {
    setFormError(null);
    startTransition(async () => {
      const result = await call();
      if (result.ok) {
        toast.success(success);
        onDone();
        return;
      }
      if (result.error) setFormError(result.error);
      applyServerFieldErrors(result.fieldErrors, fields, setError);
    });
  };
  return { pending, formError, submit };
}

type CreateInput = z.input<typeof adminUserCreateSchema>;

function CreateAdminForm({ onDone }: { onDone: () => void }) {
  const fid = useFieldIds();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<CreateInput>({
    resolver: zodResolver(adminUserCreateSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const { pending, formError, submit } = useActionSubmit(["name", "email", "password"] as const, setError);

  return (
    <form
      onSubmit={handleSubmit(() => submit(() => createAdminUserAction(getValues()), "Administrador criado.", onDone))}
      noValidate
      className="space-y-4"
    >
      {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormField id={fid("name")} label="Nome" error={errors.name?.message} required>
        <Input {...fieldA11y(fid("name"), errors.name?.message)} {...register("name")} />
      </FormField>
      <FormField id={fid("email")} label="E-mail" error={errors.email?.message} required>
        <Input type="email" autoComplete="off" {...fieldA11y(fid("email"), errors.email?.message)} {...register("email")} />
      </FormField>
      <FormField
        id={fid("password")}
        label="Senha inicial"
        error={errors.password?.message}
        description="Mínimo de 10 caracteres. Repasse por um canal seguro."
        required
      >
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y(fid("password"), errors.password?.message, true)}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" disabled={pending}>
        {pending ? "Criando…" : "Criar administrador"}
      </Button>
    </form>
  );
}

function ResetPasswordForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const fid = useFieldIds();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<z.input<typeof adminPasswordResetSchema>>({
    resolver: zodResolver(adminPasswordResetSchema),
    defaultValues: { password: "" },
  });
  const { pending, formError, submit } = useActionSubmit(["password"] as const, setError);

  return (
    <form
      onSubmit={handleSubmit(() => submit(() => resetAdminPasswordAction(userId, getValues()), "Senha redefinida.", onDone))}
      noValidate
      className="space-y-4"
    >
      {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
      <FormField id={fid("password")} label="Nova senha" error={errors.password?.message} required>
        <Input
          type="password"
          autoComplete="new-password"
          {...fieldA11y(fid("password"), errors.password?.message)}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Redefinir senha"}
      </Button>
    </form>
  );
}

export function AdminUserManager({ users, currentUserId }: { users: readonly AdminUserListItem[]; currentUserId: string }) {
  return (
    <div className="space-y-4">
      <FormDialog
        title="Novo administrador"
        trigger={
          <Button>
            <PlusIcon data-icon="inline-start" />
            Novo administrador
          </Button>
        }
      >
        {(close) => <CreateAdminForm onDone={close} />}
      </FormDialog>

      <ul className="divide-y rounded-lg border">
        {users.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {user.name}
                {user.id === currentUserId ? <Badge variant="outline">você</Badge> : null}
                {!user.active ? <Badge variant="secondary">inativo</Badge> : null}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email} · último acesso: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "nunca"}
              </p>
            </div>
            <div className="flex gap-2">
              <FormDialog
                title={`Redefinir senha de ${user.name}`}
                trigger={
                  <Button variant="outline" size="sm">
                    <KeyRoundIcon data-icon="inline-start" />
                    Senha
                  </Button>
                }
              >
                {(close) => <ResetPasswordForm userId={user.id} onDone={close} />}
              </FormDialog>
              {user.id !== currentUserId ? (
                <ActionButton
                  action={setAdminUserActiveAction.bind(null, user.id, !user.active)}
                  size="sm"
                  variant={user.active ? "ghost" : "outline"}
                  successMessage={user.active ? "Administrador desativado." : "Administrador reativado."}
                  confirm={
                    user.active
                      ? {
                          title: `Desativar ${user.name}?`,
                          description: "A pessoa perde o acesso ao painel imediatamente.",
                          confirmLabel: "Desativar",
                        }
                      : undefined
                  }
                >
                  {user.active ? "Desativar" : "Reativar"}
                </ActionButton>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
