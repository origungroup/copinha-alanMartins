# Sistema de Inscrições e Chaveamento de Jiu-Jitsu

> Memória do projeto. Mantenha atualizado — especialmente a seção **Decisões** e o **Status das fases** no final.

@AGENTS.md

---

## 1. Papel e forma de trabalhar

Você é um engenheiro de software sênior (15+ anos), responsável por construir do zero um sistema web de **inscrição de atletas em competições de Jiu-Jitsu**, com checagem pública de atletas e, futuramente, **geração de chaveamento**.

Regras de trabalho:
- Trabalhe **por fases** (seção 9). Ao terminar cada fase, pare, liste o que foi feito, como testar e o que vem a seguir. **Não avance para a próxima fase sem minha confirmação.**
- Antes de codar uma fase, apresente um plano curto (arquivos, modelos, rotas) e aguarde meu ok se houver decisão ambígua.
- Código em **TypeScript estrito**, sem `any`. Nomes de código em inglês; textos da interface em **português do Brasil**.
- Toda regra de negócio fica em uma camada de serviço testável (não dentro de componentes React).
- Escreva testes para regras de negócio (cálculo de categoria, faixa de peso, prazo de inscrição, status de pagamento).
- Não invente requisitos visuais: o design será definido depois. Use componentes neutros e bem estruturados, fáceis de re-estilizar (design tokens / variáveis CSS).
- Mantenha um `README.md` com setup, variáveis de ambiente e comandos.

---

## 2. Stack

- **Next.js (App Router) + TypeScript** — front e back no mesmo projeto (Server Actions / Route Handlers).
- **PostgreSQL + Prisma ORM** (migrations versionadas, seed de dados).
- **Tailwind CSS + shadcn/ui** — componentes acessíveis, fácil trocar o visual depois.
- **React Hook Form + Zod** — mesmos schemas validando cliente e servidor.
- **Auth.js (NextAuth)** com credenciais — **somente para administradores**.
- **Vitest** (unidade) e **Playwright** (fluxos principais E2E).
- Docker Compose para o Postgres local. `.env.example` documentado.

Responsividade obrigatória: mobile-first, testado em 360px, 768px e 1280px+. Tabelas viram cards no mobile.

---

## 3. Modelo de domínio (ponto de partida — pode refinar e justificar)

**Athlete** (cadastro permanente, reutilizado entre competições)
- id, cpf (único, só dígitos, validar dígito verificador), fullName, email, phone, city, state (UF — select), birthDate, **sex (MASCULINO/FEMININO)**, belt (faixa), **team/academia**, currentWeightClassId (opcional), createdAt, updatedAt

**Belt** (faixa) — tabela configurável: Branca, Cinza/Branca, Cinza, Cinza/Preta, Amarela… (o admin edita; inclui ordem de exibição e se é infantil/adulto).

**Event** (competição)
- id, name, slug, location, eventDate, registrationOpensAt, registrationClosesAt, status (`DRAFT` | `PUBLISHED` | `REGISTRATION_CLOSED` | `FINISHED` | `INACTIVE`), registrationsEnabled (boolean, controle manual), noticeFileUrl (edital PDF), price por inscrição (e preço do absoluto, se houver), pixKey/config de pagamento.

**AgeCategory** (por evento ou global reutilizável): ex. Pré-Mirim (4/5 anos), Mirim (6/7), Infantil… — com idade mínima/máxima.
**WeightClass**: nome ("Até 18kg", "19kg a 24kg", "25kg a 30kg"…), minKg, maxKg, sex, ageCategoryId. **Editável pelo admin — nunca hardcoded.**

**Division** = combinação Evento + Sexo + Faixa + Categoria de idade + Peso. É o agrupamento exibido na checagem (e futuramente a chave).

**Registration** (inscrição)
- id, **registrationNumber** sequencial por evento (é o "Número" da checagem), athleteId, eventId, divisionId, **snapshot** dos dados do atleta no momento da inscrição (nome, faixa, peso, academia), absolute (boolean — inscrito no absoluto), status (`PENDING_PAYMENT` | `CONFIRMED` | `CANCELLED`), observation, createdAt.
- Um atleta só pode ter **uma inscrição por evento** (índice único).

**Payment**
- id, registrationId, amount, status (`PENDING` | `PAID` | `EXPIRED` | `REFUNDED`), method (`PIX`), pixPayload (copia-e-cola), qrCodeImage, providerReference, paidAt, expiresAt.

**AdminUser** + **AuditLog** (quem alterou o quê e quando — inscrições, eventos, categorias).

---

## 4. Regras de negócio importantes

1. **Categoria de idade** é calculada automaticamente pelo **ano de nascimento** em relação ao ano do evento (padrão das federações). O atleta não escolhe livremente; o sistema sugere e o admin pode ajustar.
2. **Faixa de peso**: o select mostra apenas as faixas compatíveis com sexo + categoria de idade do atleta.
3. **Inscrição só é permitida** se: evento `PUBLISHED`, `registrationsEnabled = true` e data atual ≤ `registrationClosesAt`. Um job/checagem na leitura marca o evento como `REGISTRATION_CLOSED` ao passar do prazo.
4. Ao fazer uma inscrição, gerar o `Payment` com status `PENDING`. Inscrição só fica `CONFIRMED` quando o pagamento estiver `PAID` (na checagem aparece "CONFIRMADO").
5. Edição de dados pelo atleta (nome, faixa, peso) **não altera inscrições já confirmadas**, a não ser que o admin aprove — usar o snapshot.
6. CPF e telefone salvos normalizados (só dígitos), exibidos com máscara.

---

## 5. Telas públicas (sem login)

**Acesso por CPF + data de nascimento** (telas 5.2, 5.3 e 5.5): componente reutilizável de "identificação". Aplicar **rate limiting** por IP/CPF e mensagens genéricas de erro (não revelar se o CPF existe). Guardar a sessão do atleta identificado em cookie httpOnly de curta duração.

### 5.1 Cadastro de atleta
Campos: CPF, nome completo, e-mail, cidade, estado (UF), telefone, data de nascimento, sexo, academia/equipe, faixa, peso (select das faixas de peso). Validações com Zod, máscaras em CPF/telefone, bloqueio de CPF duplicado (sugerir "já tem cadastro? acesse aqui"). Aceite de termos/LGPD obrigatório (e campo de responsável legal quando o atleta for menor de idade).

### 5.2 Meus dados
Identificação por CPF + nascimento → exibe os dados do atleta e as inscrições dele. Campos editáveis: **nome, faixa, peso**. Demais campos somente leitura (pedido de alteração via admin).

### 5.3 Inscrição em competição
1. Lista de eventos com inscrições abertas (card com nome, data, local, prazo, valor, link do edital).
2. Ao clicar → identificação por CPF + nascimento.
3. Formulário com: CPF, nome completo, e-mail, cidade, estado, telefone, data de nascimento, peso, faixa, categoria (+ sexo, academia, opção "absoluto" se o evento oferecer). **Campos já existentes no cadastro vêm preenchidos**; só o que falta é obrigatório. Se o CPF não tiver cadastro, o mesmo formulário cria o atleta.
4. Revisão → confirmar → gera inscrição + pagamento → redireciona para a tela de pagamento.

### 5.4 Checagem de atletas
1. Seleção do evento e depois: **Masculino | Feminino | Absoluto**.
2. Lista de todos os inscritos agrupados por **Faixa + Categoria de idade + Peso** (cabeçalho do grupo como no print de referência: "FAIXA – BRANCA/CINZA – MIRIM (6/7 anos) · ATÉ 21,000 KG", com área de luta quando houver).
3. Colunas: Qtd (ordem no grupo), Nome do atleta, Número (inscrição), Academia, Abs (inscrito no absoluto), Observação/Status (CONFIRMADO / PENDENTE).
4. **Filtros**: busca por nome (com debounce, sem diferenciar acentos/maiúsculas), peso, e também faixa, categoria de idade e academia. Filtros refletidos na URL (link compartilhável).
5. Contador de atletas por grupo, grupos com só 1 atleta sinalizados (útil para o chaveamento), paginação ou virtualização se a lista for grande.
6. Mobile: cada grupo vira um bloco colapsável com cards. Só dados públicos — **nunca exibir CPF, e-mail, telefone ou data de nascimento**.

### 5.5 Pagamento
Identificação por CPF + nascimento → lista as inscrições e o status do pagamento. Se `PENDING`: mostrar **QR Code Pix + código copia-e-cola** (botão copiar), valor e vencimento. Se `PAID`: comprovante/confirmação.

**Integração**: criar a interface `PaymentProvider` (`createCharge`, `getStatus`, `handleWebhook`). Nesta fase implementar `StaticPixProvider` (gera BR Code Pix estático pela chave do evento, seguindo o padrão EMV do Banco Central) e baixa manual pelo admin. Deixar pronto o endpoint de webhook para depois plugar um provedor (Mercado Pago, Asaas, Efí etc.) sem mudar as telas.

---

## 6. Painel administrativo (`/admin`, com login)

- **Dashboard**: eventos ativos, total de inscritos, pagos vs pendentes.
- **Eventos**: criar/editar, publicar/despublicar, **inativar eventos finalizados**, **habilitar/desabilitar inscrições** manualmente, definir prazo (fechamento automático), **upload/publicação do edital (PDF)**, valores.
- **Categorias**: CRUD de faixas, categorias de idade e faixas de peso (por sexo e categoria de idade), com ordem de exibição. Opção de copiar a estrutura de categorias de um evento anterior.
- **Inscrições**: tabela com filtros, mudar categoria/peso, cancelar, dar baixa manual no pagamento, editar observação, exportar CSV/Excel.
- **Atletas**: busca e edição completa.
- **Usuários admin** e **log de auditoria**.

Proteger todas as rotas `/admin` e Server Actions administrativas no servidor (não só no front).

---

## 7. Segurança e LGPD

- Dados de menores e CPF são sensíveis: minimizar exposição, HTTPS, nunca logar CPF completo.
- Rate limit nas rotas de identificação e inscrição; proteção CSRF nas actions; validação no servidor sempre.
- Senhas de admin com hash (argon2/bcrypt).
- Política de privacidade e termo de consentimento versionados (guardar versão aceita + data).
- Deixar documentado o risco de usar CPF + nascimento como "senha" e preparar o terreno para verificação por código no e-mail/WhatsApp no futuro.

---

## 8. Estrutura sugerida

```
src/
  app/
    (public)/cadastro, meus-dados, inscricao, checagem, pagamento
    admin/...
    api/webhooks/payments
  components/ui        # shadcn
  components/features  # componentes por domínio
  server/
    services/          # regras de negócio (testadas)
    repositories/      # acesso ao Prisma
    payments/          # PaymentProvider + implementações
  lib/                 # validação de CPF, máscaras, datas, zod schemas
prisma/ schema.prisma, migrations, seed.ts
tests/ unit, e2e
```

---

## 9. Fases de entrega

1. **Fundação**: setup do projeto, Docker/Postgres, Prisma schema + migrations + seed (faixas, categorias de idade, pesos de exemplo, 1 evento, ~40 atletas fictícios), layout base responsivo, auth do admin.
2. **Atletas**: cadastro (5.1) + identificação + meus dados (5.2).
3. **Admin de eventos e categorias** (seção 6, menos inscrições).
4. **Inscrição** (5.3) com cálculo automático de categoria e regras de prazo.
5. **Checagem** (5.4) com agrupamento e filtros.
6. **Pagamento** (5.5) com Pix estático + baixa manual + gestão de inscrições no admin.
7. **Endurecimento**: testes E2E, rate limit, LGPD, auditoria, exportações.
8. *(Futuro)* **Chaveamento**: gerar chaves por divisão (eliminatória simples, separar atletas da mesma academia na 1ª rodada quando possível, byes, chave de 2/3 atletas), área de luta, PDF imprimível.
9. *(Futuro)* Integração de pagamento automático via webhook.

**Comece pela Fase 1.** Apresente o plano antes de gerar código.

---

## 10. Critérios de pronto (para toda fase)

- `npm run lint`, `npm run typecheck` e `npm test` passando.
- Funciona em mobile, tablet e desktop.
- Estados de carregamento, vazio e erro tratados em toda tela.
- README e este arquivo atualizados com decisões tomadas (seção "Decisões" abaixo).

## Decisões
_(Registre aqui as decisões de arquitetura e mudanças de requisito ao longo do projeto.)_

### Fase 1 — Fundação

1. **Versões**: Next.js 16.4 (App Router + Turbopack), React 19, Prisma **6.19** (o v7 já existe, mas foi mantido o 6 por estabilidade e por não exigir driver adapters), Auth.js **v5 beta**, Zod 4, Tailwind 4, Vitest 5, Playwright.
2. **Next 16 — mudanças relevantes**: `middleware.ts` agora se chama **`src/proxy.ts`** (deve ter export default/`proxy` de função). **Cache Components** está ativo: qualquer leitura de cookies/sessão/banco por requisição deve ficar dentro de `<Suspense>` (ou `loading.tsx`); componentes estáticos entram no shell pré-renderizado. Antes de usar uma API do Next, consulte `node_modules/next/dist/docs/`.
3. **Categorias de idade e faixas de peso pertencem ao evento** (`eventId` obrigatório). Faixas (`Belt`) são globais, com `audience` (INFANTIL/ADULTO/AMBOS). Motivo: tabelas mudam entre edições e editar uma não pode afetar eventos passados. A cópia de estrutura entre eventos virá na Fase 3.
4. **`Athlete.currentWeightClassId`** aponta para uma faixa de peso de um evento específico — serve só como **sugestão** na próxima inscrição; a inscrição sempre usa uma faixa do evento corrente.
5. **`Division` é criada sob demanda** (upsert pela chave única evento+sexo+faixa+idade+peso) no momento da inscrição. **Absoluto** é um flag na `Registration`, não uma divisão.
6. **Número de inscrição**: contador `Event.registrationSequence`, incrementado na mesma transação da criação da inscrição; único por `(eventId, registrationNumber)`.
7. **Snapshot da inscrição** em colunas próprias (`athleteName`, `athleteSex`, `beltName`, `ageCategoryName`, `weightClassName`, `team`), não JSON — permite filtrar/ordenar na checagem.
8. **Dinheiro em centavos** (`Int`). **Peso em `Decimal(6,3)`**, faixa de peso = `minKg < peso ≤ maxKg` (nulo = sem limite).
9. **Payment 1:N Registration**: permite reemitir cobrança após expirar.
10. **Consentimento LGPD** em `ConsentRecord` (versão dos termos/política, data, responsável legal quando menor).
11. **Datas "puras"** (nascimento) são `@db.Date` e tratadas como meia-noite UTC; regra de idade usa `getUTCFullYear()`.
12. **Auth do admin**: JWT (exigido pelo Credentials), 8h de sessão. `auth.config.ts` (sem banco) é usado pelo proxy; `auth.ts` tem o provider. Autorização real em `requireAdmin()` (revalida admin ativo no banco). argon2id via `@node-rs/argon2` (binário pré-compilado, sem node-gyp no Windows).
13. **Postgres no host em 5433** para não conflitar com instalações locais.
14. **Design tokens**: cores em variáveis CSS em `src/app/globals.css` (padrão shadcn) + tokens de status `--success` / `--warning` (CONFIRMADO / PENDENTE), expostos como variantes `success`/`warning` do `Badge`.
15. **Login com mensagem genérica** e verificação com hash "dummy" quando o e-mail não existe (tempo constante). Rate limit do login fica para a Fase 7.

### Fase 2 — Atletas

16. **Peso não é pedido no cadastro** (decisão do cliente). O atleta escolhe a faixa de peso **a cada inscrição** e essa escolha **atualiza `Athlete.currentWeightClassId`** (implementar na Fase 4). Em "Meus dados" o peso é editável entre as faixas compatíveis (sexo + categoria de idade) **do mesmo evento** da faixa atual; sem faixa atual, mostra "será definido na sua primeira inscrição".
17. **Faixa × idade**: faixas `INFANTIL` só até 15 anos, `ADULTO` a partir de 16, `AMBOS` (branca) sempre — por idade exata. Filtrado no cliente e revalidado no servidor (`belt-rules.ts`).
18. **Menor de idade** (idade exata < 18 na data do cadastro): nome e CPF do responsável obrigatórios, CPF diferente do atleta; gravados em `ConsentRecord` com as versões de termos/privacidade (`src/config/legal.ts`).
19. **Sessão do atleta**: cookie `copinha_athlete` httpOnly, `SameSite=Lax`, JWT HS256 (`jose`) com só o id, **30 min**, assinado com `ATHLETE_SESSION_SECRET` (separado do admin). Identificação com mensagem genérica única para "CPF não existe" e "data não confere".
20. **Rate limit** em Postgres (`RateLimitBucket`, janela fixa, UPSERT atômico): identificação 5/15 min por CPF e 20/15 min por IP; cadastro 10/h por IP. Chaves com HMAC (nunca CPF/IP em texto). `RATE_LIMIT_DISABLED=true` só funciona fora de produção (E2E).
21. **CPF duplicado no cadastro**: verificado **apenas no envio** (com rate limit), exibindo "Já tem cadastro? Acesse aqui", conforme requisito. Isso permite descobrir se um CPF está cadastrado — risco aceito e mitigado pelo rate limit.
22. **Auditoria**: `AuditLog.actorType` (`ADMIN` | `ATHLETE`); edições do atleta gravam `athlete.self_update` com antes/depois na mesma transação. Edição do cadastro **nunca** altera inscrições (snapshot).
23. **Serviços com dependências injetadas** (`AthleteServiceDeps`, `RateLimitStore`): regras testadas com fakes, implementação Prisma em `server/repositories`. Serviços puros (sem `server-only`) podem ser importados no cliente para filtros de UX.
24. **Next 16 + Cache Components mantém rotas visitadas montadas e ocultas** (React `<Activity>`). Nos testes E2E use `getByRole` (ignora elementos ocultos), não `getByLabel`.

### Fase 4 — Inscrição

25. **Todos os dados do atleta são editáveis** (requisito do cliente), em "Meus dados" e no formulário de inscrição — **exceto o CPF** (chave de identificação; alteração só pelo admin). Substitui a restrição original "só nome, faixa e peso" da seção 5.2. Toda alteração gera auditoria (`athlete.profile_update` / `athlete.profile_update_on_registration`) com antes/depois (CPF do responsável mascarado). Mudança nos dados do responsável gera novo `ConsentRecord`.
26. **Peso na inscrição atualiza o cadastro** (`currentWeightClassId`), junto com os demais dados alterados, na mesma transação da inscrição. Em "Meus dados", se sexo/nascimento mudarem e o peso atual deixar de ser compatível, ele é limpo.
27. **Sem número de registro por atleta** (decisão do cliente): o identificador exibido na checagem e na chave é o **número de inscrição** (`Registration.registrationNumber`), sequencial por evento — único por atleta no evento, já que cada atleta tem uma única inscrição por evento.
28. **Regra 3 completa**: inscrição permitida com `PUBLISHED` + `registrationsEnabled` + `registrationOpensAt ≤ agora ≤ registrationClosesAt`. `closeExpiredEvents()` marca `REGISTRATION_CLOSED` na leitura (listagem e página do evento).
29. **Transação da inscrição**: `UPDATE Event SET registrationSequence += 1` bloqueia a linha do evento (serializa inscrições simultâneas → sem número repetido nem buraco, pois rollback desfaz o incremento); revalida prazo; cria `Division` (upsert), `Registration` (snapshot, `PENDING_PAYMENT`), `Payment` (`PENDING`, valor = inscrição + absoluto) e atualiza o cadastro. Vencimento do pagamento: 72h, limitado ao fim do prazo.
30. **Categoria de idade não é editável pelo atleta** (calculada pelo ano de nascimento; ajuste é do admin). Atleta sem categoria/peso compatível é orientado a falar com a organização.
31. **CPF sem cadastro na inscrição** → link "Cadastre-se" leva a `/cadastro?next=/inscricao/<slug>`; após o cadastro volta automaticamente ao evento (só aceita `next` iniciando com `/inscricao/`).
32. **Confirmação**: `/inscricao/<slug>/confirmacao` mostra nº, valor e status Pendente. Na Fase 6 passa a levar ao QR Code Pix.
33. **Ids de formulário via `useFieldIds()`** (`useId`): com rotas mantidas ocultas pelo `<Activity>`, ids fixos se repetiam e quebravam os `<label for>`. Componentes que leem `usePathname()` ficam atrás de `<Suspense>`; páginas que usam `new Date()` chamam `await connection()` antes.

### Fase 5 — Checagem

34. **Fluxo (requisito do cliente)**: `/checagem` → escolhe o evento → **pergunta qual lista antes de exibir qualquer atleta**: **Masculino, Feminino, Absoluto Masculino ou Absoluto Feminino** → lista. A escolha fica na URL (`?lista=masculino|feminino|absoluto-masculino|absoluto-feminino`) e pode ser alternada por abas no topo.
35. **Mostra todos os inscritos, pagos ou não** (exceto cancelados). Coluna Status: **CONFIRMADO** quando o pagamento foi efetivado; **vazia** quando pendente (o cliente pediu para não informar nada). Legenda explica: "CONFIRMADO = inscrição paga · sem marcação = pagamento pendente".
36. **Absoluto**: listas próprias por sexo (Absoluto Masculino / Absoluto Feminino) com somente os inscritos no absoluto, agrupados por Faixa + Categoria (sem peso; o filtro de peso some). As listas Masculino/Feminino mostram todos os inscritos, com "X" na coluna Abs.
37. **Agrupamento** pela `Division` (Faixa + Categoria de idade + Peso), na ordem de exibição configurada; dentro do grupo, ordem alfabética. Grupo com 1 atleta recebe o selo "Sem adversário". "Número" = número de inscrição.
38. **Filtros** (busca por nome com debounce de 300 ms, sem acentos/maiúsculas; faixa, categoria, peso — exceto nas listas do absoluto — e academia) refletidos na URL junto com a lista (`lista`, `q`, `faixa`, `categoria`, `peso`, `academia`). A filtragem é feita no servidor por funções puras (`checkin-service.ts`, testadas). As opções de filtro mostram só valores com atletas.
39. **Exposição mínima**: o repositório seleciona só nome, academia, número, absoluto, status e divisão — nunca CPF, e-mail, telefone ou nascimento (verificado também em teste E2E).
40. **Mobile**: cada grupo é um `<details>` colapsável com cards; tabela a partir de 768px. Sem paginação/virtualização por enquanto (eventos de algumas centenas de atletas); reavaliar se passar de ~2 mil inscritos.

### Fase 3 — Painel administrativo (eventos e categorias)

41. **Ciclo de vida do evento** (`event-admin-service.ts`, testado): Rascunho → Publicar (exige datas coerentes, valor, absoluto com valor se oferecido, **dados do Pix** e ≥1 categoria com pesos) → Publicado (habilitar/desabilitar inscrições; despublicar só sem inscritos) → Finalizar → Inativar ↔ Reativar (volta a Finalizado). Rascunho sem inscritos pode ser excluído. Estender o fechamento de um evento `REGISTRATION_CLOSED` para o futuro o reabre (`PUBLISHED`).
42. **Endereço público (slug)** gerado do nome, editável só enquanto rascunho (evita links quebrados).
43. **Datas no horário de Brasília** (`lib/datetime.ts`, via `Intl`, sem offset fixo); **valores em reais** digitados ("80,00") convertidos para centavos (`lib/money.ts`).
44. **Categorias de idade e pesos por evento**: CRUD + **geração rápida** de faixas a partir de limites ("18, 21, 24" → Até 18kg … Acima de 24kg) + **cópia da estrutura** de outro evento (destino precisa estar vazio). Categoria/peso **com inscritos não pode ser excluído** (nem regerado), só editado — inscrições mantêm o snapshot.
45. **Faixas** (globais): criar/editar/ordem/público/ativar. Não há exclusão — faixa em uso é desativada.
46. **Atletas no admin**: busca (nome, academia ou CPF) paginada e **edição completa inclusive CPF** (`adminUpdateAthlete`, testado: CPF de outro atleta é bloqueado; peso incompatível é limpo; auditoria com CPF mascarado).
47. **Usuários admin**: criar, ativar/desativar (não pode desativar a si mesmo), redefinir senha (mín. 10 caracteres). Senhas nunca vão para a auditoria.
48. **Auditoria** em todas as ações do admin (`recordAdminAudit`, ator ADMIN, antes/depois). A tela de consulta fica para a Fase 7.
49. **Edital (PDF)**: interface `FileStorage` com implementação **local** (`storage/uploads/`, fora do git, servida por `/arquivos/...`); trocar por S3/R2/Vercel Blob na publicação em nuvem é só implementar a interface. Validação no servidor: assinatura `%PDF-` e até 10 MB (`serverActions.bodySizeLimit` e `proxyClientMaxBodySize` = 11 MB). Upload via `<form action>` + `useActionState` (funciona antes da hidratação). Chamadas de `fs` anotadas com `/* turbopackIgnore: true */` para não rastrear o projeto inteiro no build.
50. **Número de inscrição autocorrigível**: o próximo número é `GREATEST(contador, maior número existente) + 1` na mesma instrução que bloqueia o evento. Conflito de unicidade só vira "já inscrito" se for na chave (evento, atleta); outros conflitos são erros reais.
51. **Seed**: limpa também artefatos dos testes E2E (eventos `e2e-*`, faixas "E2E …", admins `e2e-*`); só sorteia as faixas oficiais; menores fictícios têm responsável com CPF válido.
52. **E2E**: `tests/e2e/global-setup.ts` pré-compila as rotas no `next dev` (≈10 s por rota na 1ª visita) e `expect.timeout` = 10 s.

### Riscos conhecidos

- **CPF + data de nascimento como "senha"**: ambos são dados fáceis de obter (documentos, redes sociais). Mitigações atuais: mensagem genérica, rate limit por CPF e IP, sessão curta, exposição mínima (CPF mascarado em "Meus dados"). **Atenção:** desde a Fase 4 o atleta identificado edita todos os dados exceto o CPF (inclusive e-mail, telefone e nascimento), o que aumenta o impacto desse risco. **Evolução planejada**: verificação por código enviado ao e-mail/WhatsApp cadastrado antes de liberar dados ou pagamento — o `IdentificationForm` + `identifyAthleteAction` são o único ponto a alterar.

## Status das fases

- [x] **Fase 1 — Fundação**
- [x] **Fase 2 — Atletas**
- [x] **Fase 3 — Admin de eventos e categorias** *(feita depois da 4 e da 5, por decisão do cliente)*
- [x] **Fase 4 — Inscrição**
- [x] **Fase 5 — Checagem**
- [ ] Fase 6 — Pagamento
- [ ] Fase 7 — Endurecimento
