// Types mirroring the backend API responses (see ../../../backend/src/routes).

export interface Company {
  id: string;
  name: string;
  industry: string;
  size: string;
  domains: string;
  createdAt: string;
}

export interface Department {
  id: string;
  companyId: string;
  name: string;
  sizeEstimate: number | null;
}

export interface CategoryTagMeta {
  id: string; // backend uuid, used as the value sent in submissions
  key: string; // stable slug, used for URL filters
  label: string;
  isFreeText: boolean;
}

/** Shape returned by GET /reviews (published reviews only). */
export interface PublishedReview {
  id: string;
  companyName: string;
  departmentName: string;
  text: string;
  rating: number | null;
  categories: { label: string; freeText?: string }[];
  publishedAt: string;
}

export type ReviewStatus =
  | 'PENDING_MODERATION'
  | 'APPROVED_DELAYED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'SCOPE_FLAGGED';

/** Shape returned by GET /moderation/queue. */
export interface ModerationReview {
  id: string;
  companyName: string;
  departmentName: string;
  text: string;
  rating: number | null;
  status: ReviewStatus;
  publishAt: string | null;
  screenFlags: { type: string; detail: string }[];
  categories: { label: string; freeText?: string }[];
  createdAt: string;
}

export interface DepartmentAggregate {
  departmentId: string;
  departmentName: string;
  reviewCount: number;
  averageRating: number | null;
  topCategories: { label: string; count: number }[];
}

export interface DepartmentTrendPoint {
  month: string;
  reviewCount: number;
  averageRating: number | null;
}

export interface ScreeningFinding {
  type: 'possible_name' | 'scope_boundary' | 'small_team';
  detail: string;
}

export interface PrecheckResponse {
  canSubmit: boolean;
  requiresSmallTeamAck: boolean;
  requiresScopeAck: boolean;
  findings: ScreeningFinding[];
  scopeResources?: { message: string; links: { label: string; url: string }[] };
}
