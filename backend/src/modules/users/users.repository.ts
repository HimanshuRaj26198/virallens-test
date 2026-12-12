import { trusted, type Types } from 'mongoose';
import { isValidObjectId } from '@shared/db/connection';
import { UserModel } from './users.model';
import type { NewUser, PublicUser, UserCredentials, UserSession } from './users.types';

type UserRecord = {
  _id: Types.ObjectId;
  userCode: string;
  name: string;
  email: string;
  sessionVersion: number;
  createdAt: Date;
};

const SESSION_FIELDS = 'userCode name email sessionVersion createdAt';

function toUserSession(record: UserRecord): UserSession {
  return {
    id: record._id.toString(),
    userCode: record.userCode,
    name: record.name,
    email: record.email,
    createdAt: record.createdAt.toISOString(),
    sessionVersion: record.sessionVersion,
  };
}

export function toPublicUser(user: UserSession): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    userCode: user.userCode,
    createdAt: user.createdAt,
  };
}

export async function findUserSessionById(userId: string): Promise<UserSession | null> {
  if (!isValidObjectId(userId)) return null;
  const record = await UserModel.findById(userId).select(SESSION_FIELDS).lean<UserRecord>();
  return record ? toUserSession(record) : null;
}

export async function findUserCredentialsByEmail(email: string): Promise<UserCredentials | null> {
  const record = await UserModel.findOne({ email })
    .select(`${SESSION_FIELDS} +passwordHash`)
    .lean<UserRecord & { passwordHash: string }>();
  return record ? { ...toUserSession(record), passwordHash: record.passwordHash } : null;
}

// Throws a duplicate key error if the email or userCode is taken; the caller decides what
// that means.
export async function createUser(newUser: NewUser): Promise<UserSession> {
  const created = await UserModel.create(newUser);
  return toUserSession({
    _id: created._id,
    userCode: created.userCode,
    name: created.name,
    email: created.email,
    sessionVersion: created.sessionVersion,
    createdAt: created.createdAt,
  });
}

export async function findPasswordHashById(userId: string): Promise<string | null> {
  if (!isValidObjectId(userId)) return null;
  const record = await UserModel.findById(userId)
    .select('+passwordHash')
    .lean<{ passwordHash: string }>();
  return record?.passwordHash ?? null;
}

export async function deleteUserRecord(userId: string): Promise<void> {
  if (!isValidObjectId(userId)) return;
  await UserModel.deleteOne({ _id: userId });
}

export async function incrementSessionVersion(userId: string): Promise<void> {
  if (!isValidObjectId(userId)) return;
  await UserModel.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
}

// sanitizeFilter rejects query operators unless marked trusted(). These are written by us, not
// taken from a request, so they're safe to trust.
const HAS_NO_USER_CODE = () => trusted({ $exists: false });

export async function findUserIdsWithoutCode(): Promise<string[]> {
  const records = await UserModel.find({ userCode: HAS_NO_USER_CODE() })
    .select('_id')
    .lean<{ _id: Types.ObjectId }[]>();
  return records.map((record) => record._id.toString());
}

// Only sets a code if the user still has none, so concurrent backfills can't overwrite each other.
// userCode is immutable, and Mongoose silently drops immutable fields from updates (the update
// still "succeeds" by bumping updatedAt). overwriteImmutable is safe here because the filter only
// matches users without a code, so an existing code can never change.
export async function setUserCodeIfMissing(userId: string, userCode: string): Promise<boolean> {
  const result = await UserModel.updateOne(
    { _id: userId, userCode: HAS_NO_USER_CODE() },
    { $set: { userCode } },
    { overwriteImmutable: true },
  );
  return result.modifiedCount === 1;
}
