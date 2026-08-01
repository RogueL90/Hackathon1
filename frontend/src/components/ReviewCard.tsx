import type { PublishedReview } from '../data/types';
import RatingStars from './RatingStars';
import CategoryTagPill from './CategoryTagPill';

interface ReviewCardProps {
  review: PublishedReview;
  showDepartment?: boolean;
}

export default function ReviewCard({ review, showDepartment = true }: ReviewCardProps) {
  return (
    <article className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {showDepartment && (
            <span className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold text-ink-600">
              {review.departmentName}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path
                fillRule="evenodd"
                d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                clipRule="evenodd"
              />
            </svg>
            Verified employment
          </span>
        </div>
        {review.rating !== null && <RatingStars rating={review.rating} size="sm" />}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink-700">{review.text}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {review.categories.map((c) => (
            <CategoryTagPill key={c.label} label={c.label} />
          ))}
        </div>
        <time className="text-xs text-ink-400" dateTime={review.publishedAt}>
          {new Date(review.publishedAt).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })}
        </time>
      </div>
    </article>
  );
}
