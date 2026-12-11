import { z } from "zod";
import { AUTH_LIMITS } from "@/lib/constants";

// Mirrors the backend rules for instant feedback. The backend validates again.
const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .max(AUTH_LIMITS.EMAIL_MAX_LENGTH, "Email is too long.")
  .pipe(z.email({ error: "Enter a valid email address." }));

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(AUTH_LIMITS.NAME_MAX_LENGTH, "Name is too long."),
  email: emailSchema,
  password: z
    .string()
    .min(
      AUTH_LIMITS.PASSWORD_MIN_LENGTH,
      `Use at least ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} characters.`,
    )
    .refine((value) => value.trim().length > 0, "Password cannot be only spaces.")
    .refine(
      (value) => new TextEncoder().encode(value).length <= AUTH_LIMITS.PASSWORD_MAX_BYTES,
      "Password is too long.",
    ),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required."),
});

export type SignupFormValues = z.infer<typeof signupSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;
