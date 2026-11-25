import { Suspense } from "react";
import type { Metadata } from "next";
import { LogOutIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { IdentificationForm } from "@/components/features/athlete/identification-form";
import { AthleteProfileForm } from "@/components/features/athlete/athlete-profile-form";
import { athleteToFormValues } from "@/components/features/athlete/athlete-form-defaults";
import { AthleteRegistrations } from "@/components/features/athlete/athlete-registrations";
import { maskCpf } from "@/lib/cpf";
import { getAthleteSessionId } from "@/server/auth/athlete-session";
import { signOutAthleteAction } from "@/server/actions/athlete-actions";
import { athleteRepository, findAthleteProfile, listActiveBelts } from "@/server/repositories/athlete-repository";
import { getWeightClassOptions } from "@/server/services/athlete-service";

export const metadata: Metadata = { title: "Meus dados" };

export default function MeusDadosPage({ searchParams }: PageProps<"/meus-dados">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <MeusDadosContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MeusDadosContent({ searchParams }: Pick<PageProps<"/meus-dados">, "searchParams">) {
  const athleteId = await getAthleteSessionId();
  const athlete = athleteId ? await findAthleteProfile(athleteId) : null;

  if (!athlete) {
    return (
      <>
        <PageHeader title="Meus dados" description="Consulte seu cadastro e suas inscrições." />
        <IdentificationForm redirectTo="/meus-dados" />
      </>
    );
  }

  const [belts, weightOptions, params] = await Promise.all([
    listActiveBelts(),
    getWeightClassOptions(athleteRepository, {
      birthDate: athlete.birthDate,
      sex: athlete.sex,
      eventId: athlete.currentWeightClassEventId,
    }),
    searchParams,
  ]);
  const justRegistered = params.cadastro === "ok";

  return (
    <>
      <PageHeader
        title={`Olá, ${athlete.fullName.split(" ")[0]}`}
        description="Seus dados de atleta e suas inscrições."
        actions={
          <form action={signOutAthleteAction}>
            <Button type="submit" variant="outline" size="sm">
              <LogOutIcon data-icon="inline-start" />
              Sair
            </Button>
          </form>
        }
      />

      {justRegistered ? (
        <Alert className="mb-6" role="status">
          <AlertDescription>Cadastro concluído! Agora você já pode se inscrever nas competições.</AlertDescription>
        </Alert>
      ) : null}

      <section className="space-y-4" aria-labelledby="inscricoes-title">
        <h2 id="inscricoes-title" className="text-xl font-semibold">
          Minhas inscrições
        </h2>
        <AthleteRegistrations registrations={athlete.registrations} />
      </section>

      <section className="mt-10 space-y-4" aria-labelledby="dados-title">
        <h2 id="dados-title" className="text-xl font-semibold">
          Meus dados
        </h2>
        <Card>
          <CardContent>
            <AthleteProfileForm
              maskedCpf={maskCpf(athlete.cpf)}
              belts={belts}
              weightOptions={weightOptions}
              defaultValues={{ ...athleteToFormValues(athlete), weightClassId: athlete.currentWeightClassId }}
            />
          </CardContent>
        </Card>
      </section>
    </>
  );
}

function ContentSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-40" />
      <Skeleton className="h-96" />
    </div>
  );
}
