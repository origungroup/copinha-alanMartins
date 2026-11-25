import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { adminLoginSchema } from "@/lib/validation/admin-auth";
import { db } from "@/server/db";
import { getDummyHash, verifyPassword } from "@/server/auth/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    error(error) {
      // Senha incorreta é um fluxo esperado, não um erro do sistema.
      const type = "type" in error ? error.type : undefined;
      if (error.name === "CredentialsSignin" || type === "CredentialsSignin") return;
      console.error("[auth]", error);
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = adminLoginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const admin = await db.adminUser.findUnique({ where: { email } });

        if (!admin || !admin.active) {
          // Mesmo custo de tempo de uma verificação real.
          await verifyPassword(await getDummyHash(), password);
          return null;
        }

        const valid = await verifyPassword(admin.passwordHash, password);
        if (!valid) return null;

        await db.adminUser.update({
          where: { id: admin.id },
          data: { lastLoginAt: new Date() },
        });

        return { id: admin.id, name: admin.name, email: admin.email };
      },
    }),
  ],
});
