"use client";

import { useActionState } from "react";
import { FileTextIcon, UploadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ActionButton } from "@/components/features/admin/action-button";
import { useFieldIds } from "@/components/features/forms/use-field-ids";
import { removeNoticeAction, uploadNoticeFormAction } from "@/server/actions/admin/event-actions";

/**
 * Upload do edital. Usa `<form action>` com Server Action: funciona mesmo antes
 * da hidratação (progressive enhancement). Validação definitiva no servidor (tamanho e assinatura PDF).
 */
export function NoticeUpload({ eventId, noticeFileUrl }: { eventId: string; noticeFileUrl: string | null }) {
  const fid = useFieldIds();
  const [state, formAction, pending] = useActionState(uploadNoticeFormAction.bind(null, eventId), null);

  return (
    <div className="space-y-4">
      {noticeFileUrl ? (
        <a
          href={noticeFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-sm font-medium underline underline-offset-4"
        >
          <FileTextIcon className="size-4" aria-hidden="true" />
          Ver edital atual
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhum edital publicado.</p>
      )}

      <form action={formAction} className="space-y-2">
        <Label htmlFor={fid("file")}>{noticeFileUrl ? "Trocar edital (PDF)" : "Arquivo do edital (PDF)"}</Label>
        <Input id={fid("file")} name="file" type="file" accept="application/pdf,.pdf" required />
        <p className="text-xs text-muted-foreground">PDF de até 10 MB.</p>
        <Button type="submit" variant="outline" disabled={pending}>
          <UploadIcon data-icon="inline-start" />
          {pending ? "Enviando…" : "Enviar edital"}
        </Button>
      </form>

      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state?.ok && !pending ? (
        <p role="status" className="text-sm text-success">
          Edital publicado.
        </p>
      ) : null}

      {noticeFileUrl ? (
        <ActionButton
          action={removeNoticeAction.bind(null, eventId)}
          variant="ghost"
          successMessage="Edital removido."
          confirm={{
            title: "Remover edital?",
            description: "O link do edital deixará de aparecer na página de inscrição.",
            confirmLabel: "Remover",
          }}
        >
          Remover edital
        </ActionButton>
      ) : null}
    </div>
  );
}
