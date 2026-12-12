import mongoose, { type ClientSession } from 'mongoose';

// With this on, every Mongoose operation awaited inside `withTransaction` joins the transaction
// automatically, so repositories don't have to thread a session through every call.
mongoose.set('transactionAsyncLocalStorage', true);

// Runs `work` as one all-or-nothing transaction (retried by the driver on transient errors).
// Operations inside must run one after another, never with Promise.all: a session supports
// only one operation at a time. `session` is only needed for native-driver calls, which don't
// join automatically.
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.transaction((session) => work(session));
}
