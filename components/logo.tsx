/** Mizania's mark: a level balance. Mizan means balance; your books, in balance. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#0e1116" />
      <path d="M32 18v26M14 22h36" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M14 22l-4.5 12M14 22l4.5 12M50 22l-4.5 12M50 22l4.5 12" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7 34h14a7 7 0 0 1-14 0zM43 34h14a7 7 0 0 1-14 0z" fill="#269b72" />
      <rect x="23" y="44" width="18" height="4.5" rx="2.25" fill="#e8b54a" />
      <circle cx="32" cy="17" r="3.6" fill="#e8b54a" />
    </svg>
  );
}
