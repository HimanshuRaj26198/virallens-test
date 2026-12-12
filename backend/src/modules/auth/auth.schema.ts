import { z } from 'zod';
import { AUTH_LIMITS } from '@shared/config/constants';

const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .max(AUTH_LIMITS.EMAIL_MAX_LENGTH, 'Email is too long.')
  .pipe(z.email({ error: 'Enter a valid email address.' }));

const newPasswordSchema = z
  .string({ error: 'Password is required.' })
  .min(
    AUTH_LIMITS.PASSWORD_MIN_LENGTH,
    `Password must be at least ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} characters.`,
  )
  .refine((value) => value.trim().length > 0, 'Password cannot be only spaces.')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= AUTH_LIMITS.PASSWORD_MAX_BYTES,
    `Password must be at most ${AUTH_LIMITS.PASSWORD_MAX_BYTES} bytes.`,
  );

export const signupSchema = z.strictObject({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(1, 'Name is required.')
    .max(AUTH_LIMITS.NAME_MAX_LENGTH, 'Name is too long.'),
  email: emailSchema,
  password: newPasswordSchema,
});

// Login does not re-check the password policy: it only has to match the stored hash.
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(AUTH_LIMITS.LOGIN_PASSWORD_MAX_LENGTH, 'Password is too long.'),
});

export const passwordConfirmationSchema = z.strictObject({
  password: z
    .string({ error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(AUTH_LIMITS.LOGIN_PASSWORD_MAX_LENGTH, 'Password is too long.'),
});

export type PasswordConfirmationInput = z.infer<typeof passwordConfirmationSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
