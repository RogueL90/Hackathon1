import type {
  CategoryTagMeta,
  Company,
  Department,
  DepartmentAggregate,
  DepartmentTrendPoint,
  ModerationReview,
  PrecheckResponse,
  PublishedReview,
} from '../data/types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { headers?: Record<string, string> } = {},
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  let body: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    const message: string =
      body && typeof body === 'object' && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message, body);
  }

  return body as T;
}

// ---- Companies & departments ----------------------------------------------

export function listCompanies(search?: string): Promise<Company[]> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return request(`/companies${qs}`);
}

export function getCompany(companyId: string): Promise<Company & { departments: Department[] }> {
  return request(`/companies/${companyId}`);
}

export function getDepartments(companyId: string): Promise<Department[]> {
  return request(`/companies/${companyId}/departments`);
}

export function getCompanyAggregate(companyId: string): Promise<DepartmentAggregate[]> {
  return request(`/companies/${companyId}/aggregate`);
}

export function getDepartmentTrend(departmentId: string, months = 6): Promise<DepartmentTrendPoint[]> {
  return request(`/companies/departments/${departmentId}/trend?months=${months}`);
}

// ---- Categories -------------------------------------------------------------

export function listCategories(): Promise<CategoryTagMeta[]> {
  return request('/categories');
}

// ---- Auth / verification ----------------------------------------------------

export interface RequestVerificationResponse {
  message: string;
  expiresInMinutes: number;
  devToken?: string;
}

export function requestVerification(email: string, companyId: string): Promise<RequestVerificationResponse> {
  return request('/auth/request-verification', {
    method: 'POST',
    body: JSON.stringify({ email, companyId }),
  });
}

export interface VerifyResponse {
  message: string;
  submissionTicket: string;
  expiresInMinutes: number;
}

export function verifyToken(token: string, companyId: string): Promise<VerifyResponse> {
  return request('/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ token, companyId }),
  });
}

// ---- Reviews ------------------------------------------------------------------

export interface ReviewInput {
  departmentId: string;
  text: string;
  rating?: number;
  categories: { tagId: string; freeText?: string }[];
  acknowledgedSmallTeam?: boolean;
  acknowledgedScope?: boolean;
}

export function precheckReview(input: Omit<ReviewInput, 'acknowledgedSmallTeam' | 'acknowledgedScope'>): Promise<PrecheckResponse> {
  return request('/reviews/precheck', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export interface SubmitReviewSuccess {
  id: string;
  status: string;
  message: string;
}

/** Throws ApiError with status 422 (blocked) or 409 (needs acknowledgement) on screening failures. */
export function submitReview(input: ReviewInput, submissionTicket: string): Promise<SubmitReviewSuccess> {
  return request('/reviews', {
    method: 'POST',
    headers: { 'x-submission-ticket': submissionTicket },
    body: JSON.stringify(input),
  });
}

export interface ListReviewsParams {
  companyId?: string;
  departmentId?: string;
  categoryKey?: string;
  page?: number;
  pageSize?: number;
}

export function listReviews(params: ListReviewsParams = {}): Promise<{
  total: number;
  page: number;
  pageSize: number;
  reviews: PublishedReview[];
}> {
  const qs = new URLSearchParams();
  if (params.companyId) qs.set('companyId', params.companyId);
  if (params.departmentId) qs.set('departmentId', params.departmentId);
  if (params.categoryKey) qs.set('categoryKey', params.categoryKey);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request(`/reviews${suffix}`);
}

// ---- Moderation (requires shared moderator key) --------------------------------

export function getModerationQueue(
  moderatorKey: string,
  status: 'pending' | 'approved' | 'rejected' | 'all' = 'pending',
): Promise<ModerationReview[]> {
  return request(`/moderation/queue?status=${status}`, {
    headers: { 'x-moderator-key': moderatorKey },
  });
}

export function approveReview(
  reviewId: string,
  moderatorKey: string,
  moderator: string,
  reason?: string,
): Promise<{ id: string; status: string; publishAt: string }> {
  return request(`/moderation/${reviewId}/approve`, {
    method: 'POST',
    headers: { 'x-moderator-key': moderatorKey },
    body: JSON.stringify({ moderator, reason }),
  });
}

export function rejectReview(
  reviewId: string,
  moderatorKey: string,
  moderator: string,
  reason?: string,
): Promise<{ id: string; status: string }> {
  return request(`/moderation/${reviewId}/reject`, {
    method: 'POST',
    headers: { 'x-moderator-key': moderatorKey },
    body: JSON.stringify({ moderator, reason }),
  });
}
