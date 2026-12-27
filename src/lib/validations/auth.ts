import { z } from "zod";
import { sq } from "@/lib/i18n/sq";

export const loginSchema = z.object({
  company: z.string().trim().max(120).optional(),
  email: z.string().email(sq.auth.emailInvalid),
  password: z.string().min(1, sq.auth.required),
  remember: z.boolean().optional(),
});

export const forgotSchema = z.object({
  company: z.string().trim().max(120).optional(),
  email: z.string().email(sq.auth.emailInvalid),
});

export const resetSchema = z
  .object({
    token: z.string().min(10),
    password: z.string().min(8, "Fjalëkalimi duhet të ketë të paktën 8 karaktere."),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: sq.auth.passwordMismatch,
    path: ["confirmPassword"],
  });
