import { prisma } from "../db";

const DEFAULT_DAILY_LIMIT_PER_COMPANY = 20;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

/**
 * Coarse per-company daily submission cap to blunt review-bombing (positive
 * or negative) without tying the counter to any individual account
 * (plan.md 4 — "Rate limiting per account/company").
 */
export async function checkAndIncrementCompanyRateLimit(
  companyId: string,
  limit: number = DEFAULT_DAILY_LIMIT_PER_COMPANY
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const dateKey = todayKey();

  const counter = await prisma.submissionCounter.upsert({
    where: { companyId_dateKey: { companyId, dateKey } },
    create: { companyId, dateKey, count: 0 },
    update: {},
  });

  if (counter.count >= limit) {
    return { allowed: false, count: counter.count, limit };
  }

  const updated = await prisma.submissionCounter.update({
    where: { companyId_dateKey: { companyId, dateKey } },
    data: { count: { increment: 1 } },
  });

  return { allowed: true, count: updated.count, limit };
}
