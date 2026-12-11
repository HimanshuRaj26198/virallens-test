import { USER_CODE } from '@shared/config/constants';
import { isDuplicateKeyError } from '@shared/db/connection';
import { logger } from '@shared/logger/logger';
import { generateRandomCode } from '@utils/random-code';
import { createUser, findUserIdsWithoutCode, setUserCodeIfMissing } from './users.repository';
import type { NewUserInput, UserSession } from './users.types';

export function generateUserCode(): string {
  return generateRandomCode({
    prefix: USER_CODE.PREFIX,
    length: USER_CODE.LENGTH,
    alphabet: USER_CODE.ALPHABET,
  });
}

// Runs `attempt` with fresh codes until one isn't taken. The unique index is the real
// guarantee; this only handles the (rare) collision gracefully.
async function withUniqueUserCode<T>(attempt: (userCode: string) => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries += 1) {
    try {
      return await attempt(generateUserCode());
    } catch (error) {
      const canRetry = tries < USER_CODE.MAX_GENERATION_ATTEMPTS;
      if (!canRetry || !isDuplicateKeyError(error, 'userCode')) throw error;
    }
  }
}

// Email duplicates are re-thrown for the caller to handle.
export function createUserWithUniqueCode(input: NewUserInput): Promise<UserSession> {
  return withUniqueUserCode((userCode) => createUser({ ...input, userCode }));
}

// Gives every user created before userCode existed a code. Idempotent; safe on every startup.
export async function assignMissingUserCodes(): Promise<void> {
  const userIds = await findUserIdsWithoutCode();
  for (const userId of userIds) {
    await withUniqueUserCode((userCode) => setUserCodeIfMissing(userId, userCode));
  }
  if (userIds.length > 0) logger.info({ count: userIds.length }, 'Assigned missing user codes');
}
