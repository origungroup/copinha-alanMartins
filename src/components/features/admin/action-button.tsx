"use client";

import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/actions/action-result";

interface ActionButtonProps {
  /** Server Action já com os argumentos (ex.: `eventStatusAction.bind(null, id, "publish")`). */
  action: () => Promise<ActionResult>;
  children: ReactNode;
  successMessage?: string;
  /** Se informado, pede confirmação antes de executar. */
  confirm?: { title: string; description: string; confirmLabel?: string };
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
}

/** Botão que executa uma Server Action, com confirmação opcional e feedback por toast. */
export function ActionButton({
  action,
  children,
  successMessage,
  confirm,
  variant = "outline",
  size,
  className,
}: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const execute = () => {
    startTransition(async () => {
      const result = await action();
      setOpen(false);
      if (result.ok) {
        if (successMessage) toast.success(successMessage);
      } else {
        toast.error(result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? "Não foi possível concluir a ação.");
      }
    });
  };

  if (!confirm) {
    return (
      <Button type="button" variant={variant} size={size} className={className} disabled={pending} onClick={execute}>
        {children}
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                execute();
              }}
            >
              {pending ? "Aguarde…" : (confirm.confirmLabel ?? "Confirmar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
