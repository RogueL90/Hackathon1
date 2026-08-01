import { useEffect, useState } from 'react';
import { ApiError, approveReview, getModerationQueue, rejectReview } from '../api/client';
import type { ModerationReview } from '../data/types';
import RatingStars from '../components/RatingStars';
import { getModeratorKey, saveModeratorKey } from '../utils/session';

type Filter = 'pending' | 'approved' | 'rejected' | 'all';

export default function ModerationPage() {
  const [moderatorKey, setModeratorKey] = useState(getModeratorKey());
  const [keyInput, setKeyInput] = useState(getModeratorKey());
  const [filter, setFilter] = useState<Filter>('pending');
  const [items, setItems] = useState<ModerationReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actingOn, setActingOn] = useState<string | null>(null);

  const load = () => {
    if (!moderatorKey) return;
    setLoading(true);
    setError(null);
    getModerationQueue(moderatorKey, filter)
      .then(setItems)
      .catch((e) => {
        setItems([]);
        setError(e instanceof ApiError ? e.message : 'Failed to load moderation queue');
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [moderatorKey, filter]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveModeratorKey(keyInput);
    setModeratorKey(keyInput);
  };

  const handleApprove = async (id: string) => {
    setActingOn(id);
    try {
      await approveReview(id, moderatorKey, 'web-moderator');
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to approve review');
    } finally {
      setActingOn(null);
    }
  };

  const handleReject = async (id: string) => {
    setActingOn(id);
    try {
      await rejectReview(id, moderatorKey, 'web-moderator');
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to reject review');
    } finally {
      setActingOn(null);
    }
  };

  if (!moderatorKey) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <h1 className="text-2xl font-bold text-ink-900">Moderator sign-in</h1>
        <p className="mt-1 text-ink-500">
          Enter the shared moderator key configured on the backend (
          <code className="rounded bg-ink-100 px-1.5 py-0.5 text-xs">MODERATOR_API_KEY</code>) to
          access the queue.
        </p>
        <form onSubmit={handleSaveKey} className="mt-6 space-y-4">
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Moderator key"
            className="w-full rounded-xl border border-ink-200 px-4 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
          />
          <button
            type="submit"
            className="w-full rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Continue
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Moderation queue</h1>
          <p className="mt-1 text-ink-500">
            Human review before publish, per the trust &amp; safety spec — automated
            screening catches obvious cases, this catches the rest.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            saveModeratorKey('');
            setModeratorKey('');
            setKeyInput('');
          }}
          className="text-sm font-medium text-ink-400 hover:text-ink-600"
        >
          Sign out
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(['pending', 'approved', 'rejected', 'all'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition-colors ${
              filter === f
                ? 'bg-brand-600 text-white'
                : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
      )}

      <div className="mt-6 space-y-4">
        {loading && <p className="text-center text-ink-400">Loading…</p>}
        {!loading &&
          items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900">
                    {item.companyName} — {item.departmentName}
                  </p>
                  <p className="text-xs text-ink-400">
                    Submitted {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.rating !== null && <RatingStars rating={item.rating} size="sm" />}
                  <StatusBadge status={item.status} />
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-700">{item.text}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                {item.categories.map((c) => (
                  <span
                    key={c.label}
                    className="inline-flex items-center rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-600"
                  >
                    {c.label}
                  </span>
                ))}
              </div>

              {item.screenFlags.length > 0 && (
                <div className="mt-4 space-y-2">
                  {item.screenFlags.map((f, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-inset ring-amber-200"
                    >
                      <span aria-hidden>⚠️</span>
                      <span>{f.detail}</span>
                    </div>
                  ))}
                </div>
              )}

              {(item.status === 'PENDING_MODERATION' || item.status === 'SCOPE_FLAGGED') && (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={actingOn === item.id}
                    onClick={() => handleApprove(item.id)}
                    className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={actingOn === item.id}
                    onClick={() => handleReject(item.id)}
                    className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}
              {item.status === 'APPROVED_DELAYED' && item.publishAt && (
                <p className="mt-4 text-xs text-ink-400">
                  Approved — will publish at {new Date(item.publishAt).toLocaleString()}
                </p>
              )}
            </article>
          ))}
        {!loading && items.length === 0 && !error && (
          <p className="rounded-2xl border border-dashed border-ink-300 p-8 text-center text-ink-500">
            Nothing here right now.
          </p>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: ModerationReview['status'] }) {
  const styles: Record<ModerationReview['status'], string> = {
    PENDING_MODERATION: 'bg-amber-100 text-amber-700',
    SCOPE_FLAGGED: 'bg-orange-100 text-orange-700',
    APPROVED_DELAYED: 'bg-sky-100 text-sky-700',
    PUBLISHED: 'bg-emerald-100 text-emerald-700',
    REJECTED: 'bg-red-100 text-red-700',
  };
  const labels: Record<ModerationReview['status'], string> = {
    PENDING_MODERATION: 'Pending',
    SCOPE_FLAGGED: 'Scope flagged',
    APPROVED_DELAYED: 'Approved (delayed)',
    PUBLISHED: 'Published',
    REJECTED: 'Rejected',
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>{labels[status]}</span>
  );
}
