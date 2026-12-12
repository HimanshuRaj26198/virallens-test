import OpenAI from 'openai';
import { config } from '@shared/config/env';

const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_RETRIES = 2;

// The app's one OpenAI client. Only shared/llm imports it; modules use the functions in
// language-model.ts and embeddings.ts.
export const openai = new OpenAI({
  apiKey: config.llm.apiKey,
  timeout: REQUEST_TIMEOUT_MS,
  maxRetries: MAX_RETRIES,
});
