import bcrypt from 'bcryptjs';
import {
  createUserWithUniqueCode,
  findPasswordHashById,
  findUserCredentialsByEmail,
  findUserSessionById,
  incrementSessionVersion,
  toPublicUser,
  type UserSession,
} from '@modules/users';
import { AUTH_LIMITS } from '@shared/config/constants';
import { isDuplicateKeyError } from '@shared/db/connection';
import { BadRequestError, ConflictError, UnauthorizedError } from '@shared/errors/app-error';
import { signAccessToken, verifyAccessToken } from '@shared/security/access-token';
import type { LoginInput, SignupInput } from './auth.schema';
import type { AuthResult } from './auth.types';

const INVALID_CREDENTIALS_MESSAGE = 'Incorrect email or password.';

// Compared against when the email doesn't exist, so a login takes the same time either way
// and response timing doesn't reveal which emails have accounts.
let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= bcrypt.hash('timing-equalizer', AUTH_LIMITS.BCRYPT_ROUNDS);
  return dummyHashPromise;
}

function issueSession(user: UserSession): AuthResult {
  const token = signAccessToken({ userId: user.id, sessionVersion: user.sessionVersion });
  return { user: toPublicUser(user), token };
}

export async function signup(input: SignupInput): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(input.password, AUTH_LIMITS.BCRYPT_ROUNDS);
  try {
    const user = await createUserWithUniqueCode({
      name: input.name,
      email: input.email,
      passwordHash,
    });
    return issueSession(user);
  } catch (error) {
    if (isDuplicateKeyError(error, 'email')) {
      throw new ConflictError('An account with this email already exists.', 'EMAIL_TAKEN');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await findUserCredentialsByEmail(input.email);
  const hash = user?.passwordHash ?? (await getDummyHash());
  const passwordMatches = await bcrypt.compare(input.password, hash);
  if (!user || !passwordMatches) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE, 'INVALID_CREDENTIALS');
  }
  return issueSession(user);
}

// For irreversible actions (deleting the account): a stolen session alone isn't enough.
export async function confirmPassword(userId: string, password: string): Promise<void> {
  const hash = await findPasswordHashById(userId);
  const matches = hash ? await bcrypt.compare(password, hash) : false;
  // 400, not 401: the session is valid, only the confirmation is wrong.
  if (!matches) throw new BadRequestError('Incorrect password.', 'INVALID_PASSWORD');
}

// Revokes every token for this user, so a copied cookie stops working after logout.
export async function logout(token: string | null): Promise<void> {
  const claims = token ? verifyAccessToken(token) : null;
  if (claims) await incrementSessionVersion(claims.userId);
}

// The user must still exist and the token must belong to the current session version.
export async function resolveSession(token: string): Promise<UserSession | null> {
  const claims = verifyAccessToken(token);
  if (!claims) return null;
  const user = await findUserSessionById(claims.userId);
  if (!user || user.sessionVersion !== claims.sessionVersion) return null;
  return user;
}
