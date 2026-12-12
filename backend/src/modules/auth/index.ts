export { authRouter } from './auth.routes';
export { getAuth, requireAuth } from './auth.middleware';
export { passwordConfirmationSchema, type PasswordConfirmationInput } from './auth.schema';
export { confirmPassword } from './auth.service';
export type { AuthContext } from './auth.types';
