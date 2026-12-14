import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/features/common/empty-state";
import { PageHeader } from "@/components/features/common/page-header";
import { formatCpf } from "@/lib/cpf";
import { requireAdmin } from "@/server/auth/require-admin";
import { searchAthletes } from "@/server/repositories/athlete-admin-repository";

export const metadata: Metadata = { title: "Atletas" };

type Props = PageProps<"/admin/atletas">;

export default function AdminAtletasPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader title="Atletas" description="Busque por nome, CPF ou academia." />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AthleteSearch searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

async function AthleteSearch({ searchParams }: Pick<Props, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const q = first(params.q).slice(0, 100);
  const page = Math.max(1, Number.parseInt(first(params.pagina), 10) || 1);
  const { athletes, total, pageCount } = await searchAthletes(q, page);

  const pageHref = (p: number) => `/admin/atletas?${new URLSearchParams({ ...(q ? { q } : {}), pagina: String(p) })}`;

  return (
    <div className="space-y-4">
      {/* Formulário GET: a busca fica na URL. */}
      <form action="/admin/atletas" className="flex gap-2" role="search">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" type="search" defaultValue={q} placeholder="Nome, CPF ou academia" aria-label="Buscar atleta" className="pl-8" />
        </div>
        <Button type="submit">Buscar</Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "atleta" : "atletas"}
        {q ? ` para “${q}”` : ""}
      </p>

      {athletes.length === 0 ? (
        <EmptyState title="Nenhum atleta encontrado" />
      ) : (
        <>
          <div className="hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CPF</TableHead>
                  <TableHead>Academia</TableHead>
                  <TableHead>Faixa</TableHead>
                  <TableHead>Cidade</TableHead>
                  <TableHead className="text-right">Inscrições</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {athletes.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Link href={`/admin/atletas/${a.id}`} className="font-medium underline-offset-4 hover:underline">
                        {a.fullName}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular-nums">{formatCpf(a.cpf)}</TableCell>
                    <TableCell>{a.team}</TableCell>
                    <TableCell>{a.belt.name}</TableCell>
                    <TableCell>
                      {a.city}/{a.state}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{a._count.registrations}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y rounded-lg border md:hidden">
            {athletes.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/atletas/${a.id}`} className="block px-4 py-3">
                  <p className="font-medium">{a.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatCpf(a.cpf)} · {a.team} · {a.belt.name}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Paginação" className="flex items-center justify-between gap-2">
          <Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}>
            <Link href={pageHref(page - 1)} aria-disabled={page <= 1}>
              Anterior
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {page} de {pageCount}
          </span>
          <Button
            asChild
            variant="outline"
            size="sm"
            className={page >= pageCount ? "pointer-events-none opacity-50" : ""}
          >
            <Link href={pageHref(page + 1)} aria-disabled={page >= pageCount}>
              Próxima
            </Link>
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
