// Mirrors the backend response envelope.
export type ApiErrorDetail = { field: string; message: string };

export type ApiSuccessBody<T> = { success: true; data: T };

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type ApiFailureBody = {
  success: false;
  error: { code: string; message: string; details?: ApiErrorDetail[] };
};
