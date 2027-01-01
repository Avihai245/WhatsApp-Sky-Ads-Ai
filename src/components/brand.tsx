import { cn } from '@/lib/utils';

export const BRAND_NAME = 'Sky CRM';

/** The Sky cloud, holding three dots: somebody is writing. */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={cn('shrink-0 overflow-visible', className)}
      width={Math.round(size * 1.3)}
      height={size}
      viewBox="0 0 64 49"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M17 41A12 12 0 0 1 16.13 17.03A15 15 0 0 1 45.48 15.09A13 13 0 1 1 47 41Z"
        fill="var(--popover, #fff)"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinejoin="round"
        style={{ paintOrder: 'stroke' }}
      />
      <g fill="var(--sky, #0F6FD6)">
        <circle cx="21" cy="28" r="3.7" />
        <circle cx="32" cy="28" r="3.7" />
        <circle cx="43" cy="28" r="3.7" />
      </g>
    </svg>
  );
}

export function BrandWord({ className }: { className?: string }) {
  return <span className={cn('brand-word', className)}>{BRAND_NAME}</span>;
}

export function Brand({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-foreground', className)} dir="ltr">
      <BrandMark size={size} />
      <BrandWord className="text-xl" />
    </span>
  );
}
