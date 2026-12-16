export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" fill="none">
      <rect x="1" y="3" width="18" height="21" rx="5" fill="var(--brand)" transform="rotate(-10 10 14)" />
      <rect x="7" y="5" width="19" height="22" rx="5" fill="var(--accent-primary)" />
      <path d="M12 13h9m-9 5h6" stroke="var(--accent-ink)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
