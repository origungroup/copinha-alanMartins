import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
  password: z.string().min(1, "Informe a senha.").max(200),
});

export type AdminLoginInput = z.input<typeof adminLoginSchema>;
