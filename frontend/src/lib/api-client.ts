import { API_BASE_PATH } from "@/lib/constants";
import type { ApiErrorDetail, ApiFailureBody, ApiSuccessBody } from "@/types/api";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Checks the shape instead of using `instanceof`: when a module is reloaded (Fast Refresh in dev)
// there can be two ApiError classes alive, and `instanceof` silently fails across them.
export function isApiError(error: unknown): error is ApiError {
  return (
    error instanceof Error &&
    error.name === "ApiError" &&
    "status" in error &&
    typeof error.status === "number" &&
    "code" in error &&
    typeof error.code === "string"
  );
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  // Plain values are sent as JSON. FormData (file uploads) is sent as multipart, and the
  // browser sets the Content-Type boundary itself.
  body?: unknown;
  signal?: AbortSignal;
};

function encodeBody(body: unknown): Pick<RequestInit, "body" | "headers"> {
  if (body === undefined) return {};
  if (body instanceof FormData) return { body };
  return { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
}

const NETWORK_ERROR_MESSAGE = "Can't reach the server. Check your connection and try again.";
const UNKNOWN_ERROR_MESSAGE = "Something went wrong. Please try again.";

function isFailureBody(value: unknown): value is ApiFailureBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === false &&
    "error" in value
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// The only place in the app that calls fetch(). Requests go to our own origin and are proxied
// to the backend, so the httpOnly session cookie is sent automatically.
async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = "GET", body, signal } = options;
  try {
    return await fetch(`${API_BASE_PATH}${path}`, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      ...encodeBody(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const json = await readJson(response);
  if (isFailureBody(json)) {
    const { code, message, details } = json.error;
    return new ApiError(response.status, code, message, details);
  }
  return new ApiError(response.status, "UNKNOWN_ERROR", UNKNOWN_ERROR_MESSAGE);
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return ((await readJson(response)) as ApiSuccessBody<T>).data;
}

export type ServerEvent = { event: string; data: unknown };

// One Server-Sent Events block: "event: x" and one or more "data: …" lines.
function parseServerEvent(block: string): ServerEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (!data.length) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) as unknown };
  } catch {
    return null;
  }
}

async function readServerEvents(
  body: ReadableStream<Uint8Array>,
  onEvent: (e: ServerEvent) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const parsed = parseServerEvent(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      if (parsed) onEvent(parsed);
      boundary = buffer.indexOf("\n\n");
    }
  }
}

// POSTs JSON and reads the response as a stream of Server-Sent Events. A request that fails
// before streaming (validation, not found) still throws a normal ApiError.
export async function apiEventStream(
  path: string,
  options: { body: unknown; signal?: AbortSignal; onEvent: (event: ServerEvent) => void },
): Promise<void> {
  const response = await send(path, { method: "POST", body: options.body, signal: options.signal });
  if (!response.ok) throw await toApiError(response);
  if (!response.body) throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  try {
    await readServerEvents(response.body, options.onEvent);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  }
}

// For file downloads: the body is raw bytes, but errors still use the JSON envelope.
export async function apiRequestBytes(
  path: string,
  options: Pick<RequestOptions, "signal"> = {},
): Promise<ArrayBuffer> {
  const response = await send(path, options);
  if (!response.ok) throw await toApiError(response);
  return response.arrayBuffer();
}
