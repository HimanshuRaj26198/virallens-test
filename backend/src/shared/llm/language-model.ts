import type { Response, ResponseInput } from 'openai/resources/responses/responses';
import { z } from 'zod';
import { AppError } from '@shared/errors/app-error';
import { openai } from './openai-client';

// Every model call goes through these three functions. They never log what they send or
// receive: prompts and answers hold document text.

// Reasoning depth for every call. "low" is supported by every current model, and our tasks
// (transcribe, answer from given sources, summarize) need care, not long deliberation.
const REASONING_EFFORT = 'low';

export type ModelRequest = {
  model: string;
  instructions: string;
  input: string | ResponseInput;
  maxOutputTokens: number;
  signal?: AbortSignal;
};

export class ModelOutputError extends AppError {
  constructor(message: string) {
    super(502, 'MODEL_OUTPUT_INVALID', message);
  }
}

function baseParams(request: ModelRequest) {
  return {
    model: request.model,
    instructions: request.instructions,
    input: request.input,
    max_output_tokens: request.maxOutputTokens,
    reasoning: { effort: REASONING_EFFORT },
    // Document text and answers are never kept on OpenAI's side for later retrieval.
    store: false,
  } as const;
}

function assertComplete(response: Response): void {
  if (response.status === 'completed') return;
  const reason = response.incomplete_details?.reason ?? response.status ?? 'unknown';
  throw new ModelOutputError(`The model did not finish its response (${reason}).`);
}

export async function completeText(request: ModelRequest): Promise<string> {
  const response = await openai.responses.create(baseParams(request), {
    signal: request.signal,
  });
  assertComplete(response);
  return response.output_text;
}

type JsonRequest<S extends z.ZodType> = ModelRequest & { schemaName: string; schema: S };

// Structured output: the model is constrained to the JSON schema, and the result is checked
// again with zod, so callers get a typed value or an error, never half-valid JSON.
export async function completeJson<S extends z.ZodType>(
  request: JsonRequest<S>,
): Promise<z.infer<S>> {
  const jsonSchema = z.toJSONSchema(request.schema);
  // The meta-schema URL isn't part of the format the API accepts.
  delete jsonSchema.$schema;
  const response = await openai.responses.create(
    {
      ...baseParams(request),
      text: {
        format: { type: 'json_schema', name: request.schemaName, schema: jsonSchema, strict: true },
      },
    },
    { signal: request.signal },
  );
  assertComplete(response);
  let parsed: unknown;
  try {
    parsed = JSON.parse(response.output_text);
  } catch {
    throw new ModelOutputError('The model returned malformed JSON.');
  }
  const result = request.schema.safeParse(parsed);
  if (!result.success) throw new ModelOutputError('The model returned JSON of the wrong shape.');
  return result.data;
}

// Streams the answer text, calling onDelta for each piece, and resolves with the full text.
export async function streamText(
  request: ModelRequest & { onDelta: (delta: string) => void },
): Promise<string> {
  const stream = await openai.responses.create(
    { ...baseParams(request), stream: true },
    { signal: request.signal },
  );
  let text = '';
  for await (const event of stream) {
    if (event.type === 'response.output_text.delta') {
      text += event.delta;
      request.onDelta(event.delta);
    } else if (event.type === 'response.completed') {
      return text;
    } else if (event.type === 'response.incomplete' || event.type === 'response.failed') {
      assertComplete(event.response);
    } else if (event.type === 'error') {
      throw new ModelOutputError('The model stream failed.');
    }
  }
  throw new ModelOutputError('The model stream ended before the response completed.');
}
