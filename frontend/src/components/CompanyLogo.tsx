import type { Company } from '../data/types';
import { accentColor, logoInitials } from '../utils/companyDisplay';

export default function CompanyLogo({
  company,
  size = 'md',
}: {
  company: Pick<Company, 'id' | 'name'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims = size === 'lg' ? 'h-16 w-16 text-xl' : size === 'sm' ? 'h-9 w-9 text-xs' : 'h-12 w-12 text-sm';
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-2xl font-bold text-white ${dims}`}
      style={{ backgroundColor: accentColor(company.id) }}
    >
      {logoInitials(company.name)}
    </div>
  );
}
