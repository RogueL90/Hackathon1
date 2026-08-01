/**
 * Mirrors the ReviewStatus values enforced at the application layer, since
 * SQLite has no native enum support (see prisma/schema.prisma).
 */
export const REVIEW_STATUS = {
  PENDING_MODERATION: "PENDING_MODERATION",
  APPROVED_DELAYED: "APPROVED_DELAYED",
  PUBLISHED: "PUBLISHED",
  REJECTED: "REJECTED",
  SCOPE_FLAGGED: "SCOPE_FLAGGED",
} as const;

export type ReviewStatus = (typeof REVIEW_STATUS)[keyof typeof REVIEW_STATUS];
