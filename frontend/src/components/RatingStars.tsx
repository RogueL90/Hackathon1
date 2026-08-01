interface RatingStarsProps {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
  showValue?: boolean;
}

const sizeClasses: Record<NonNullable<RatingStarsProps['size']>, string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
};

export default function RatingStars({ rating, size = 'md', showValue = false }: RatingStarsProps) {
  const rounded = Math.round(rating);
  return (
    <span className={`inline-flex items-center gap-1 ${sizeClasses[size]}`}>
      <span className="text-amber-400" aria-hidden>
        {'★★★★★'.slice(0, rounded)}
        <span className="text-ink-200">{'★★★★★'.slice(rounded)}</span>
      </span>
      {showValue && (
        <span className="font-semibold text-ink-700">{rating.toFixed(1)}</span>
      )}
    </span>
  );
}
