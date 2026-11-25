import { Suspense } from "react";
import type { Metadata } from "next";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { AthleteRegistrationForm } from "@/components/features/athlete/athlete-registration-form";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { listActiveBelts } from "@/server/repositories/athlete-repository";

export const metadata: Metadata = { title: "Cadastro de atleta" };

export default function CadastroPage({ searchParams }: PageProps<"/cadastro">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Cadastro de atleta"
        description="Faça seu cadastro uma única vez e use-o para se inscrever em todas as competições."
      />
      <Suspense fallback={<FormSkeleton />}>
        <RegistrationFormLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RegistrationFormLoader({ searchParams }: Pick<PageProps<"/cadastro">, "searchParams">) {
  const [{ next }, belts] = await Promise.all([searchParams, listActiveBelts()]);
  // Só aceita voltar para páginas de inscrição.
  const nextPath = safeRedirectPath(typeof next === "string" ? next : undefined, "");
  const returnTo = nextPath.startsWith("/inscricao/") ? nextPath : undefined;

  return (
    <>
      {returnTo ? (
        <Alert className="mb-6">
          <AlertDescription>Após o cadastro, você volta automaticamente para a inscrição do evento.</AlertDescription>
        </Alert>
      ) : null}
      <AthleteRegistrationForm belts={belts} next={returnTo} />
    </>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando formulário">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}
