import { prisma } from "../db";

const MIN_DELAY_HOURS = 1;
const MAX_DELAY_HOURS = 72;

/**
 * Randomized 1-72h delay between moderator approval and public visibility,
 * so review timing can't be correlated with e.g. "only one person joined
 * that team this week" (plan.md 5.1).
 */
export function computePublishAt(from: Date = new Date()): Date {
  const hours = MIN_DELAY_HOURS + Math.random() * (MAX_DELAY_HOURS - MIN_DELAY_HOURS);
  return new Date(from.getTime() + hours * 60 * 60 * 1000);
}

/**
 * Moves any APPROVED_DELAYED reviews whose publishAt has passed into
 * PUBLISHED. Called on an interval from index.ts and also opportunistically
 * before read queries so demos don't require waiting on the real clock.
 */
export async function promoteDuePublications(): Promise<number> {
  const now = new Date();
  const due = await prisma.review.findMany({
    where: { status: "APPROVED_DELAYED", publishAt: { lte: now } },
    select: { id: true },
  });
  if (due.length === 0) return 0;

  await prisma.review.updateMany({
    where: { id: { in: due.map((r) => r.id) } },
    data: { status: "PUBLISHED", publishedAt: now },
  });
  return due.length;
}
