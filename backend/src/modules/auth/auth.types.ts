import type { PublicUser } from '@modules/users';

export type AuthContext = {
  userId: string;
  // Server-side only: names the user's storage folder. Never sent to the client.
  userCode: string;
  user: PublicUser;
};

export type AuthResult = {
  user: PublicUser;
  token: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express types are augmented through this namespace.
  namespace Express {
    interface Request {
      // Set only by requireAuth, from the verified cookie token. Read it through getAuth().
      auth?: AuthContext;
    }
  }
}
