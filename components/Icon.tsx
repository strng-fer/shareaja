export type IconName = "file" | "refresh" | "copy" | "check" | "new" | "theme" | "external";

const PATHS: Record<IconName, string[]> = {
  file: ["M2 2h6l3 3v9H2z", "M8 2v3h3"],
  refresh: ["M13 8a5 5 0 1 1-1.6-3.7", "M13 2v3h-3"],
  copy: ["M5 2h7v9H5z", "M2 5v9h7"],
  check: ["M2 8l3 3 6-7"],
  new: ["M8 2v12", "M2 8h12"],
  theme: ["M8 2a6 6 0 1 0 0 12z", "M8 2a6 6 0 0 1 0 12"],
  external: ["M6 2h8v8", "M14 2L3 13"],
};

export function Icon({ name, size = 12 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
