import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SHORTCUTS = [
  { href: "/inscricao", title: "Inscrever-se", description: "Veja as competições com inscrições abertas." },
  { href: "/checagem", title: "Checagem de atletas", description: "Confira os inscritos por faixa, idade e peso." },
  { href: "/pagamento", title: "Pagamento", description: "Consulte o status e pague sua inscrição via Pix." },
  { href: "/meus-dados", title: "Meus dados", description: "Consulte e atualize seu cadastro." },
  { href: "/cadastro", title: "Cadastro de atleta", description: "Primeira vez? Faça seu cadastro." },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Inscrições de Jiu-Jitsu</h1>
        <p className="max-w-2xl text-muted-foreground">
          Cadastre-se, inscreva-se nas competições, confira a checagem de atletas e acompanhe seu pagamento.
        </p>
      </section>

      <section aria-label="Atalhos" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SHORTCUTS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </section>
    </div>
  );
}
