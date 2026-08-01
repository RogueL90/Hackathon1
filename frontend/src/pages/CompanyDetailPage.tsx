import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCompany, getCompanyAggregate, listCategories, listReviews } from '../api/client';
import type { CategoryTagMeta, Company, Department, DepartmentAggregate, PublishedReview } from '../data/types';
import CompanyLogo from '../components/CompanyLogo';
import RatingStars from '../components/RatingStars';
import ReviewCard from '../components/ReviewCard';
import NotFormalComplaintBanner from '../components/NotFormalComplaintBanner';

export default function CompanyDetailPage() {
  const { companyId } = useParams<{ companyId: string }>();

  const [company, setCompany] = useState<(Company & { departments: Department[] }) | null>(null);
  const [aggregate, setAggregate] = useState<DepartmentAggregate[]>([]);
  const [categories, setCategories] = useState<CategoryTagMeta[]>([]);
  const [reviews, setReviews] = useState<PublishedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeDepartmentId, setActiveDepartmentId] = useState<string | 'all'>('all');
  const [activeCategoryKey, setActiveCategoryKey] = useState<string | 'all'>('all');

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setNotFound(false);
      try {
        const [companyData, aggregateData, cats] = await Promise.all([
          getCompany(companyId!),
          getCompanyAggregate(companyId!),
          listCategories(),
        ]);
        if (cancelled) return;
        setCompany(companyData);
        setAggregate(aggregateData);
        setCategories(cats);
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;

    listReviews({
      companyId,
      departmentId: activeDepartmentId === 'all' ? undefined : activeDepartmentId,
      categoryKey: activeCategoryKey === 'all' ? undefined : activeCategoryKey,
      pageSize: 50,
    })
      .then((res) => {
        if (!cancelled) setReviews(res.reviews);
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      });

    return () => {
      cancelled = true;
    };
  }, [companyId, activeDepartmentId, activeCategoryKey]);

  const overallRating = useMemo(() => {
    const withRating = aggregate.filter((d) => d.averageRating !== null);
    const totalReviews = aggregate.reduce((sum, d) => sum + d.reviewCount, 0);
    if (totalReviews === 0) return null;
    const weighted = withRating.reduce((sum, d) => sum + (d.averageRating ?? 0) * d.reviewCount, 0);
    return weighted / totalReviews;
  }, [aggregate]);

  const totalReviews = aggregate.reduce((sum, d) => sum + d.reviewCount, 0);

  const topCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of aggregate) {
      for (const c of d.topCategories) counts[c.label] = (counts[c.label] ?? 0) + c.count;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [aggregate]);
  const maxFreq = topCategories.length > 0 ? topCategories[0][1] : 1;

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-ink-500">Loading…</div>;
  }

  if (notFound || !company) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink-900">Company not found</h1>
        <Link to="/" className="mt-4 inline-block text-brand-600 hover:underline">
          ← Back to browse
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/" className="text-sm font-medium text-ink-500 hover:text-brand-600">
        ← Back to browse
      </Link>

      <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <CompanyLogo company={company} size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">{company.name}</h1>
            <p className="text-ink-500">
              {company.industry} · {company.size}
            </p>
            <div className="mt-2 flex items-center gap-2">
              {overallRating !== null ? (
                <RatingStars rating={overallRating} showValue />
              ) : (
                <span className="text-ink-400">No reviews yet</span>
              )}
              <span className="text-sm text-ink-400">
                · {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          </div>
        </div>
        <Link
          to={`/submit?companyId=${company.id}`}
          className="inline-flex items-center justify-center rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          Share a review about {company.name}
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-6">
            <NotFormalComplaintBanner />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold uppercase tracking-wide text-ink-500">
              Department
            </span>
            <button
              type="button"
              onClick={() => setActiveDepartmentId('all')}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                activeDepartmentId === 'all'
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50'
              }`}
            >
              All
            </button>
            {company.departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setActiveDepartmentId(dept.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeDepartmentId === dept.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50'
                }`}
              >
                {dept.name}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold uppercase tracking-wide text-ink-500">
              Category
            </span>
            <select
              value={activeCategoryKey}
              onChange={(e) => setActiveCategoryKey(e.target.value)}
              className="rounded-full bg-white px-3 py-1.5 text-sm text-ink-600 ring-1 ring-inset ring-ink-200 focus:outline-none focus:ring-brand-400"
            >
              <option value="all">All categories</option>
              {categories.map((tag) => (
                <option key={tag.id} value={tag.key}>
                  {tag.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 space-y-4">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} showDepartment={activeDepartmentId === 'all'} />
            ))}
            {reviews.length === 0 && (
              <p className="rounded-2xl border border-dashed border-ink-300 p-8 text-center text-ink-500">
                No reviews match these filters yet.
              </p>
            )}
          </div>
        </div>

        <aside className="space-y-6">
          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">
              Most reported categories
            </h2>
            <div className="mt-4 space-y-3">
              {topCategories.map(([label, count]) => (
                <div key={label}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink-700">{label}</span>
                    <span className="text-ink-400">{count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${(count / maxFreq) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {topCategories.length === 0 && (
                <p className="text-sm text-ink-400">No data yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">
              Departments
            </h2>
            <ul className="mt-4 space-y-3">
              {aggregate.map((dept) => (
                <li key={dept.departmentId} className="flex items-center justify-between text-sm">
                  <span className="text-ink-700">{dept.departmentName}</span>
                  <span className="flex items-center gap-2 text-ink-500">
                    {dept.averageRating !== null ? (
                      <RatingStars rating={dept.averageRating} size="sm" showValue />
                    ) : (
                      <span className="text-ink-400">—</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
