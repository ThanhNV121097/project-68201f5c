/**
 * Mây Ngọt's mark: a cloud (mây) drawn from three circles on a rounded base,
 * in currentColor. public/favicon.svg is the same mark.
 */
export default function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      <circle cx="11" cy="17.5" r="6" />
      <circle cx="18.5" cy="13" r="7.5" />
      <circle cx="25" cy="18.5" r="4.5" />
      <rect x="5" y="18" width="24.5" height="5.5" rx="2.75" />
    </svg>
  );
}
