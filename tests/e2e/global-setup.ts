import { request, type FullConfig } from "@playwright/test";

/**
 * Aquecimento: o `next dev` compila cada rota na primeira visita (≈10 s por rota).
 * Visitar todas as rotas antes dos testes evita timeouts quando vários testes
 * rodam em paralelo. Em CI com build de produção, este passo é rápido.
 */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL ?? "http://localhost:3000";
  const ctx = await request.newContext({ baseURL, timeout: 120_000 });

  const visit = async (path: string) => {
    try {
      return await (await ctx.get(path, { maxRedirects: 0 })).text();
    } catch {
      return "";
    }
  };

  const eventSlug = "copinha-alan-martins-2027";
  for (const path of [
    "/",
    "/cadastro",
    "/meus-dados",
    "/inscricao",
    `/inscricao/${eventSlug}`,
    `/inscricao/${eventSlug}/confirmacao`,
    "/checagem",
    `/checagem/${eventSlug}`,
    `/checagem/${eventSlug}?lista=masculino`,
    "/termos",
    "/privacidade",
    "/admin/login",
  ]) {
    await visit(path);
  }

  // Login do admin pela API do Auth.js para compilar as rotas protegidas.
  const csrf = (await (await ctx.get("/api/auth/csrf")).json()) as { csrfToken: string };
  await ctx.post("/api/auth/callback/credentials", {
    form: {
      csrfToken: csrf.csrfToken,
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@copinha.local",
      password: process.env.SEED_ADMIN_PASSWORD ?? "admin-dev-123",
    },
    maxRedirects: 0,
  });

  const eventsHtml = await visit("/admin/eventos");
  const eventId = /\/admin\/eventos\/(c[a-z0-9]{20,})/.exec(eventsHtml)?.[1];
  const athletesHtml = await visit("/admin/atletas");
  const athleteId = /\/admin\/atletas\/(c[a-z0-9]{20,})/.exec(athletesHtml)?.[1];

  for (const path of [
    "/admin",
    "/admin/eventos/novo",
    ...(eventId ? [`/admin/eventos/${eventId}`, `/admin/eventos/${eventId}/categorias`] : []),
    "/admin/categorias",
    ...(athleteId ? [`/admin/atletas/${athleteId}`] : []),
    "/admin/usuarios",
  ]) {
    await visit(path);
  }

  await ctx.dispose();
}
