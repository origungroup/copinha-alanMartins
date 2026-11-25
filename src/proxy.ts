import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Checagem otimista: redireciona para /admin/login quem não tem sessão
 * (regras no callback `authorized` de auth.config.ts).
 * NÃO substitui a autorização no servidor — toda página/action administrativa
 * que lê ou altera dados deve chamar `requireAdmin()`.
 */
export default auth;

export const config = {
  matcher: ["/admin/:path*"],
};
