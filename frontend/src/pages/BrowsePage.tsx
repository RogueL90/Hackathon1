import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCompanyAggregate, listCategories, listCompanies } from '../api/client';
import type { CategoryTagMeta, Company, DepartmentAggregate } from '../data/types';
import CompanyLogo from '../components/CompanyLogo';
import RatingStars from '../components/RatingStars';
import CategoryTagPill from '../components/CategoryTagPill';

interface CompanySummary {
  company: Company;
  reviewCount: number;
  averageRating: number | null;
  topCategoryLabels: string[];
}

export default function BrowsePage() {
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<CategoryTagMeta[]>([]);
  const [activeCategoryLabels, setActiveCategoryLabels] = useState<Set<string>>(new Set());
  const [summaries, setSummaries] = useState<CompanySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [companies, cats] = await Promise.all([listCompanies(), listCategories()]);
        if (cancelled) return;
        setCategories(cats);

        const aggregates = await Promise.all(
          companies.map((c) => getCompanyAggregate(c.id).catch(() => [] as DepartmentAggregate[])),
        );
        if (cancelled) return;

        const built = companies.map((company, idx) => {
          const deptAggs = aggregates[idx];
          const reviewCount = deptAggs.reduce((sum, d) => sum + d.reviewCount, 0);
          const ratings = deptAggs.filter((d) => d.averageRating !== null);
          const averageRating =
            ratings.length > 0
              ? ratings.reduce((sum, d) => sum + (d.averageRating ?? 0) * d.reviewCount, 0) / reviewCount
              : null;
          const categoryCounts: Record<string, number> = {};
          for (const d of deptAggs) {
            for (const c of d.topCategories) {
              categoryCounts[c.label] = (categoryCounts[c.label] ?? 0) + c.count;
            }
          }
          const topCategoryLabels = Object.entries(categoryCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([label]) => label);
          return { company, reviewCount, averageRating, topCategoryLabels };
        });

        setSummaries(built);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load companies');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleCategory = (label: string) => {
    setActiveCategoryLabels((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const filtered = useMemo(() => {
    return summaries.filter(({ company, topCategoryLabels }) => {
      const matchesSearch =
        search.trim() === '' ||
        company.name.toLowerCase().includes(search.trim().toLowerCase()) ||
        company.industry.toLowerCase().includes(search.trim().toLowerCase());
      const matchesCategory =
        activeCategoryLabels.size === 0 || topCategoryLabels.some((l) => activeCategoryLabels.has(l));
      return matchesSearch && matchesCategory;
    });
  }, [summaries, search, activeCategoryLabels]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-12 text-white sm:px-10">
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Is this normal here, or just me?
        </h1>
        <p className="mt-3 max-w-2xl text-brand-50">
          Search anonymized, aggregated workplace climate reports by company and
          department. Spot patterns of everyday microaggressions before they're
          dismissed as "just one bad day."
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company or industry…"
            className="w-full max-w-md rounded-full border-0 px-5 py-3 text-ink-900 shadow-lg outline-none ring-2 ring-transparent focus:ring-brand-300 sm:w-96"
          />
          <Link
            to="/submit"
            className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-700 shadow-lg transition-colors hover:bg-brand-50"
          >
            Share your experience
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">
          Filter by category
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((tag) => {
            const active = activeCategoryLabels.has(tag.label);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleCategory(tag.label)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50'
                }`}
              >
                {tag.label}
              </button>
            );
          })}
          {activeCategoryLabels.size > 0 && (
            <button
              type="button"
              onClick={() => setActiveCategoryLabels(new Set())}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink-500 hover:text-ink-700"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">
            {loading ? 'Loading…' : `${filtered.length} ${filtered.length === 1 ? 'company' : 'companies'}`}
          </h2>
        </div>

        {error && (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Couldn't reach the backend at {import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'}. Is it
            running? ({error})
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filtered.map(({ company, reviewCount, averageRating, topCategoryLabels }) => (
            <Link
              key={company.id}
              to={`/company/${company.id}`}
              className="group flex flex-col rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                <CompanyLogo company={company} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-lg font-semibold text-ink-900 group-hover:text-brand-700">
                    {company.name}
                  </h3>
                  <p className="text-sm text-ink-500">
                    {company.industry} · {company.size}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    {averageRating !== null ? (
                      <RatingStars rating={averageRating} size="sm" showValue />
                    ) : (
                      <span className="text-sm text-ink-400">No reviews yet</span>
                    )}
                    <span className="text-xs text-ink-400">
                      · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                    </span>
                  </div>
                </div>
              </div>
              {topCategoryLabels.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {topCategoryLabels.map((label) => (
                    <CategoryTagPill key={label} label={label} />
                  ))}
                </div>
              )}
            </Link>
          ))}
          {!loading && filtered.length === 0 && !error && (
            <p className="col-span-full rounded-2xl border border-dashed border-ink-300 p-8 text-center text-ink-500">
              No companies match your search or filters.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
