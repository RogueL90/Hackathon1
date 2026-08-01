import { prisma } from "../db";

export async function getCompanyAggregate(companyId: string) {
  const departments = await prisma.department.findMany({ where: { companyId } });

  const results = await Promise.all(
    departments.map(async (dept) => {
      const publishedReviews = await prisma.review.findMany({
        where: { departmentId: dept.id, status: "PUBLISHED" },
        include: { categories: { include: { tag: true } } },
      });

      const ratings = publishedReviews.map((r) => r.rating).filter((r): r is number => typeof r === "number");
      const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;

      const categoryCounts: Record<string, number> = {};
      for (const review of publishedReviews) {
        for (const rc of review.categories) {
          categoryCounts[rc.tag.label] = (categoryCounts[rc.tag.label] || 0) + 1;
        }
      }

      return {
        departmentId: dept.id,
        departmentName: dept.name,
        reviewCount: publishedReviews.length,
        averageRating: avgRating !== null ? Math.round(avgRating * 100) / 100 : null,
        topCategories: Object.entries(categoryCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([label, count]) => ({ label, count })),
      };
    })
  );

  return results;
}

/** Monthly trend of review volume + average rating for a department. */
export async function getDepartmentTrend(departmentId: string, months = 6) {
  const since = new Date();
  since.setMonth(since.getMonth() - months);

  const reviews = await prisma.review.findMany({
    where: { departmentId, status: "PUBLISHED", publishedAt: { gte: since } },
    select: { rating: true, publishedAt: true },
  });

  const buckets: Record<string, { count: number; ratingSum: number; ratingCount: number }> = {};
  for (const r of reviews) {
    if (!r.publishedAt) continue;
    const key = r.publishedAt.toISOString().slice(0, 7); // "YYYY-MM"
    buckets[key] = buckets[key] || { count: 0, ratingSum: 0, ratingCount: 0 };
    buckets[key].count += 1;
    if (typeof r.rating === "number") {
      buckets[key].ratingSum += r.rating;
      buckets[key].ratingCount += 1;
    }
  }

  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => ({
      month,
      reviewCount: b.count,
      averageRating: b.ratingCount > 0 ? Math.round((b.ratingSum / b.ratingCount) * 100) / 100 : null,
    }));
}
