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
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal } = options;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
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

  if (response.status === 204) return undefined as T;

  const json = await readJson(response);
  if (!response.ok) {
    if (isFailureBody(json)) {
      const { code, message, details } = json.error;
      throw new ApiError(response.status, code, message, details);
    }
    throw new ApiError(response.status, "UNKNOWN_ERROR", UNKNOWN_ERROR_MESSAGE);
  }
  return (json as ApiSuccessBody<T>).data;
}
