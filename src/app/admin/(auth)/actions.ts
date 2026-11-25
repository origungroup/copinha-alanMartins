"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { adminLoginSchema } from "@/lib/validation/admin-auth";

export interface LoginState {
  error?: string;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = adminLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Verifique o e-mail e a senha informados." };
  }

  try {
    // Em caso de sucesso, signIn lança um redirect para /admin.
    await signIn("credentials", { ...parsed.data, redirectTo: "/admin" });
  } catch (error) {
    if (error instanceof AuthError) {
      // Mensagem genérica: não revela se o e-mail existe.
      return { error: "E-mail ou senha inválidos." };
    }
    throw error;
  }
  return {};
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/admin/login" });
}
