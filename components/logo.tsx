export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0e1116" />
      <path d="M20 14h24v36l-4-3-4 3-4-3-4 3-4-3-4 3z" fill="#fff" />
      <path d="M25 24h14M25 31h14M25 38h8" stroke="#269b72" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
