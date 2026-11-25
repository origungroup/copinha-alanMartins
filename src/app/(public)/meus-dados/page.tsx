import { Suspense } from "react";
import type { Metadata } from "next";
import { LogOutIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { IdentificationForm } from "@/components/features/athlete/identification-form";
import { OwnDataForm } from "@/components/features/athlete/own-data-form";
import { AthleteReadonlyData } from "@/components/features/athlete/athlete-readonly-data";
import { AthleteRegistrations } from "@/components/features/athlete/athlete-registrations";
import { getAthleteSessionId } from "@/server/auth/athlete-session";
import { signOutAthleteAction } from "@/server/actions/athlete-actions";
import { athleteRepository, findAthleteProfile, listActiveBelts } from "@/server/repositories/athlete-repository";
import { getExactAge } from "@/server/services/age-category";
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
      currentWeightClassEventId: athlete.currentWeightClass?.event.id ?? null,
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Dados editáveis</CardTitle>
          </CardHeader>
          <CardContent>
            <OwnDataForm
              defaultValues={{
                fullName: athlete.fullName,
                beltId: athlete.beltId,
                weightClassId: athlete.currentWeightClassId,
              }}
              age={getExactAge(athlete.birthDate, new Date())}
              belts={belts}
              weightOptions={weightOptions}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cadastro</CardTitle>
          </CardHeader>
          <CardContent>
            <AthleteReadonlyData athlete={athlete} />
          </CardContent>
        </Card>
      </div>

      <section className="mt-8 space-y-4" aria-labelledby="inscricoes-title">
        <h2 id="inscricoes-title" className="text-xl font-semibold">
          Minhas inscrições
        </h2>
        <AthleteRegistrations registrations={athlete.registrations} />
      </section>
    </>
  );
}

function ContentSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
