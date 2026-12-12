import {
  Annotation,
  END,
  START,
  StateGraph,
  type LangGraphRunnableConfig,
} from '@langchain/langgraph';
import { searchUserChunks, type RetrievedChunk } from '@modules/retrieval';
import { ANSWER_TEXT, CHAT_LIMITS } from '@shared/config/constants';
import { config } from '@shared/config/env';
import { completeJson, streamText } from '@shared/llm/language-model';
import { ANSWER_INSTRUCTIONS, answerRequest } from '@shared/llm/prompts/answer.prompt';
import {
  UNDERSTAND_INSTRUCTIONS,
  understandRequest,
  understandSchema,
  type HistoryTurn,
} from '@shared/llm/prompts/understand.prompt';
import { logger } from '@shared/logger/logger';
import { createSentinelGuard, verifyAnswer, type VerifiedAnswer } from './answer-verification';
import { listLibrary } from './document-directory';
import { describeLibrary } from './library-reply';
import type { AnswerEvent } from './chat.types';

// The answer pipeline as a LangGraph graph:
//
//   understand ─┬─ (small talk) → converse → END
//               ├─ (about the vault itself) → library → END
//               └─ retrieve ─┬─ (nothing relevant) → notFound → END
//                            └─ generate → verify → END
//
// Each run gets { thread_id, user_id } in `configurable`. user_id comes from the verified
// session (never from the request body) and is what retrieval filters on, so a run can only
// ever see its own user's chunks. No checkpointer: history lives in our own messages
// collection, where it can be deleted and redacted.

const AnswerState = Annotation.Root({
  question: Annotation<string>,
  history: Annotation<HistoryTurn[]>,
  route: Annotation<'question' | 'library' | 'conversation'>,
  searchQuery: Annotation<string>,
  // Set only when the message is small talk; the reply then goes out without any search.
  conversationReply: Annotation<string | null>,
  sources: Annotation<RetrievedChunk[]>,
  draft: Annotation<string>,
  result: Annotation<VerifiedAnswer | null>,
});

type State = typeof AnswerState.State;
type StreamEvent = Extract<AnswerEvent, { event: 'status' | 'token' }>;

export type AnswerRunConfig = {
  configurable: { thread_id: string; user_id: string };
  signal?: AbortSignal;
};

function emit(runConfig: LangGraphRunnableConfig, event: StreamEvent): void {
  runConfig.writer?.(event);
}

function userIdOf(runConfig: LangGraphRunnableConfig): string {
  const userId: unknown = runConfig.configurable?.user_id;
  // Fail closed: without a user there is nothing it is safe to search.
  if (typeof userId !== 'string' || !userId) throw new Error('Answer run without a user_id');
  return userId;
}

// Small talk gets a reply, questions about the vault get its listing, and anything else becomes
// a standalone search query. If this step fails, the message is treated as a question and
// searched as written: the safe default.
async function understand(state: State, runConfig: LangGraphRunnableConfig) {
  try {
    const result = await completeJson({
      model: config.llm.chatModel,
      instructions: UNDERSTAND_INSTRUCTIONS,
      input: understandRequest(state.history, state.question),
      maxOutputTokens: CHAT_LIMITS.UNDERSTAND_MAX_OUTPUT_TOKENS,
      schemaName: 'message_understanding',
      schema: understandSchema,
      signal: runConfig.signal,
    });
    const reply = result.reply.trim();
    if (result.kind === 'conversation' && reply) {
      return { route: 'conversation' as const, conversationReply: reply };
    }
    if (result.kind === 'library') return { route: 'library' as const };
    return { route: 'question' as const, searchQuery: result.searchQuery.trim() || state.question };
  } catch (error) {
    if (runConfig.signal?.aborted) throw error;
    logger.warn({ err: error }, 'Understanding step failed; searching with the message as is');
    return { route: 'question' as const, searchQuery: state.question };
  }
}

function routeAfterUnderstand(state: State): 'converse' | 'library' | 'retrieve' {
  if (state.route === 'conversation') return 'converse';
  if (state.route === 'library') return 'library';
  return 'retrieve';
}

// Lists the user's own documents from the vault's records; the model is not involved.
async function library(_state: State, runConfig: LangGraphRunnableConfig) {
  const documents = await listLibrary(userIdOf(runConfig));
  return {
    result: { outcome: 'library', content: describeLibrary(documents), citations: [] },
  } satisfies Partial<State>;
}

function converse(state: State) {
  return {
    result: { outcome: 'conversation', content: state.conversationReply ?? '', citations: [] },
  } satisfies Partial<State>;
}

async function retrieve(state: State, runConfig: LangGraphRunnableConfig) {
  emit(runConfig, { event: 'status', data: { stage: 'searching' } });
  const { chunks } = await searchUserChunks({
    userId: userIdOf(runConfig),
    query: state.searchQuery,
    signal: runConfig.signal,
  });
  return { sources: chunks };
}

// The relevance gate: with no source above the threshold, the model is never called.
function routeAfterRetrieve(state: State): 'generate' | 'notFound' {
  return state.sources.length ? 'generate' : 'notFound';
}

function notFound() {
  return {
    result: { outcome: 'not_found', content: ANSWER_TEXT.NOT_FOUND, citations: [] },
  } satisfies Partial<State>;
}

async function generate(state: State, runConfig: LangGraphRunnableConfig) {
  emit(runConfig, { event: 'status', data: { stage: 'writing' } });
  const onDelta = createSentinelGuard((text) =>
    emit(runConfig, { event: 'token', data: { text } }),
  );
  const sources = state.sources.map((chunk, index) => ({ ...chunk, marker: index + 1 }));
  const draft = await streamText({
    model: config.llm.chatModel,
    instructions: ANSWER_INSTRUCTIONS,
    // The user's own words, not the rewrite: the rewrite is only for finding passages.
    input: answerRequest(state.question, sources),
    maxOutputTokens: CHAT_LIMITS.ANSWER_MAX_OUTPUT_TOKENS,
    signal: runConfig.signal,
    onDelta,
  });
  return { draft };
}

function verify(state: State) {
  const result = verifyAnswer(state.draft, state.sources);
  if (result.rejection) logger.warn({ rejection: result.rejection }, 'Answer rejected');
  return { result };
}

export const answerGraph = new StateGraph(AnswerState)
  .addNode('understand', understand)
  .addNode('converse', converse)
  .addNode('library', library)
  .addNode('retrieve', retrieve)
  .addNode('notFound', notFound)
  .addNode('generate', generate)
  .addNode('verify', verify)
  .addEdge(START, 'understand')
  .addConditionalEdges('understand', routeAfterUnderstand, ['converse', 'library', 'retrieve'])
  .addEdge('converse', END)
  .addEdge('library', END)
  .addConditionalEdges('retrieve', routeAfterRetrieve, ['generate', 'notFound'])
  .addEdge('generate', 'verify')
  .addEdge('verify', END)
  .addEdge('notFound', END)
  .compile();

type RunInput = { question: string; history: HistoryTurn[] };

// Runs the graph, forwarding status and token events as they happen, and resolves with the
// verified result.
export async function runAnswerGraph(
  input: RunInput,
  runConfig: AnswerRunConfig,
  onEvent: (event: StreamEvent) => void,
): Promise<VerifiedAnswer> {
  const stream = await answerGraph.stream(
    {
      ...input,
      route: 'question',
      searchQuery: '',
      conversationReply: null,
      sources: [],
      draft: '',
      result: null,
    },
    { ...runConfig, streamMode: ['custom', 'values'] },
  );
  let result: VerifiedAnswer | null = null;
  for await (const [mode, chunk] of stream) {
    if (mode === 'custom') onEvent(chunk as StreamEvent);
    else if (mode === 'values') result = chunk.result ?? result;
  }
  if (!result) throw new Error('The answer graph finished without a result');
  return result;
}
