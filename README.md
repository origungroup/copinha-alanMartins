# Copinha — Inscrições de Jiu-Jitsu

Sistema web de inscrição de atletas em competições de Jiu-Jitsu, com checagem pública de atletas, pagamento via Pix e, futuramente, geração de chaveamento.

> Requisitos completos, fases de entrega e decisões de arquitetura: veja [CLAUDE.md](CLAUDE.md).

## Stack

| Camada | Tecnologia |
| --- | --- |
| App | Next.js 16 (App Router, Turbopack, Cache Components) + TypeScript estrito |
| Banco | PostgreSQL 16 (Docker) + Prisma 6 |
| UI | Tailwind CSS 4 + shadcn/ui (Radix) — visual via design tokens em `src/app/globals.css` |
| Formulários | React Hook Form + Zod (mesmos schemas no cliente e no servidor) |
| Auth (admin) | Auth.js v5 (Credentials, JWT) + argon2id |
| Testes | Vitest (unidade) + Playwright (E2E em 360px, 768px e 1280px) |

## Pré-requisitos

- Node.js 22+ (desenvolvido com Node 24)
- Docker Desktop (para o Postgres local)

## Setup

```bash
npm install
cp .env.example .env          # troque AUTH_SECRET e ATHLETE_SESSION_SECRET por segredos aleatórios (openssl rand -base64 33)
npm run db:up                 # sobe o Postgres em localhost:5433
npm run db:migrate            # aplica as migrations
npm run db:seed               # faixas, 1 evento, categorias, pesos, ~40 atletas e o admin
npm run dev                   # http://localhost:3000
```

Painel administrativo: <http://localhost:3000/admin> — login com `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` do `.env` (padrão de dev: `admin@copinha.local` / `admin-dev-123`).

> O `db:seed` cria um evento e ~40 atletas **fictícios** para desenvolvimento e testes. **Não rode em produção** e troque a senha do admin. Na primeira visita a cada tela, o modo de desenvolvimento leva alguns segundos para compilar.

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `DATABASE_URL` | Conexão Postgres. Padrão aponta para o container do `docker-compose.yml` (porta 5433). |
| `AUTH_SECRET` | Segredo do Auth.js para assinar/criptografar a sessão. Gere com `npx auth secret`. |
| `AUTH_URL` | Opcional. URL pública da aplicação; com `AUTH_TRUST_HOST=true` é deduzida da requisição (funciona em qualquer porta). |
| `AUTH_TRUST_HOST` | `true` para deduzir a URL pela requisição / quando atrás de proxy reverso. |
| `ATHLETE_SESSION_SECRET` | Segredo (≥ 32 caracteres, diferente do `AUTH_SECRET`) que assina o cookie do atleta e o hash das chaves de rate limit. |
| `RATE_LIMIT_DISABLED` | `true` desliga o rate limit **somente fora de produção** (usado pelo Playwright). Não defina no `.env`. |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | Administrador criado/atualizado pelo seed. |
| `LOCAL_STORAGE_DIR` | Opcional. Pasta dos editais em PDF (padrão `storage/uploads`, fora do git). Em nuvem, trocar a implementação de `FileStorage` em `src/server/storage`. |

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint (proíbe `any`) |
| `npm run typecheck` | Gera tipos de rotas e roda `tsc --noEmit` |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:e2e` | Testes E2E (Playwright; requer banco + seed). Primeira vez: `npx playwright install chromium` |
| `npm run db:up` / `db:down` | Sobe/derruba o Postgres |
| `npm run db:migrate` | Cria/aplica migrations em dev |
| `npm run db:deploy` | Aplica migrations em produção |
| `npm run db:seed` | Popula dados de exemplo |
| `npm run db:reset` | Apaga o banco, reaplica migrations e roda o seed |
| `npm run db:studio` | Prisma Studio |

## Estrutura

```text
src/
  app/
    (public)/             # home, cadastro, meus-dados, inscricao, checagem, pagamento
    admin/(auth)/login    # login do admin
    admin/(panel)/...     # painel (protegido)
    api/auth/[...nextauth]
    arquivos/[...path]    # serve os editais gravados no armazenamento local
  auth.ts, auth.config.ts # Auth.js
  proxy.ts                # checagem otimista de /admin (antigo "middleware")
  components/ui           # shadcn
  components/layout       # header, navegação, footer
  components/features     # componentes por domínio
  config/                 # navegação
  server/
    services/             # regras de negócio puras/testáveis (deps injetadas)
    repositories/         # implementação Prisma das dependências dos serviços
    actions/              # Server Actions (validação Zod + rate limit + serviço)
    auth/                 # requireAdmin, sessão do atleta, hash de senha
    security/             # HMAC de identificadores, rate limiter
    storage/              # armazenamento de arquivos (edital em PDF)
    db.ts                 # Prisma Client
  lib/                    # CPF, telefone, UF, formatação, schemas Zod
prisma/ schema.prisma, migrations/, seed.ts
tests/ unit/, e2e/
```

## Segurança

- Todas as rotas `/admin` passam pelo `proxy.ts` (checagem otimista) **e** toda leitura/alteração administrativa chama `requireAdmin()` no servidor, que revalida o admin no banco.
- Senhas com argon2id (parâmetros OWASP). Login com mensagem genérica e tempo constante para e-mails inexistentes.
- CPF e telefone persistidos só com dígitos; `maskCpf()` para qualquer exibição/log administrativo.

## Observações de ambiente (Windows)

- Rode os comandos pelo **PowerShell** ou pelo terminal do VS Code. No Git Bash o Vitest falha com `Vitest failed to find the runner` (diferença de caixa na letra do drive, `/c/` × `C:/`).
- O Next 16 não permite dois `next dev` na mesma pasta: pare o servidor de desenvolvimento antes de `npm run test:e2e` (ou deixe o Playwright reutilizá-lo rodando na porta 3000).

Se `npm test` falhar com `Cannot find module './rolldown-binding.wasi.cjs'`, o binário nativo do rolldown não foi instalado (bug do npm com dependências opcionais). Ele já está declarado em `optionalDependencies`; rode `npm install` novamente.
