export function BrandMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="12" height="13" fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth="1" />
      <rect x="6" y="0" width="4" height="3" fill="var(--accent-primary)" />
      <rect x="5" y="7" width="6" height="1" fill="var(--text-primary)" />
      <rect x="5" y="10" width="4" height="1" fill="var(--text-secondary)" />
    </svg>
  );
}
