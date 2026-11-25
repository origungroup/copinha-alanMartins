import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { AthleteRegistrationForm } from "@/components/features/athlete/athlete-registration-form";
import { listActiveBelts } from "@/server/repositories/athlete-repository";

export const metadata: Metadata = { title: "Cadastro de atleta" };

export default function CadastroPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Cadastro de atleta"
        description="Faça seu cadastro uma única vez e use-o para se inscrever em todas as competições."
      />
      <Suspense fallback={<FormSkeleton />}>
        <RegistrationFormLoader />
      </Suspense>
    </div>
  );
}

async function RegistrationFormLoader() {
  await connection(); // dados do banco a cada requisição (faixas são editáveis pelo admin)
  const belts = await listActiveBelts();
  return <AthleteRegistrationForm belts={belts} />;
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
