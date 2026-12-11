// The shape of a user that is safe to send to the client.
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  // The user's own public identifier (e.g. USR-56C38). Shown to them; not a secret.
  userCode: string;
  createdAt: string;
};

// Server-side view of the signed-in user.
export type UserSession = PublicUser & { sessionVersion: number };

export type UserCredentials = UserSession & { passwordHash: string };

export type NewUser = {
  userCode: string;
  name: string;
  email: string;
  passwordHash: string;
};

export type NewUserInput = Omit<NewUser, 'userCode'>;
