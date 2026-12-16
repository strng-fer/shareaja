export type IconName = "file" | "refresh" | "copy" | "check" | "new" | "sun" | "moon" | "external" | "image" | "arrow" | "text" | "help" | "close" | "paste" | "lock" | "chevron" | "download";

const PATHS: Record<IconName, string[]> = {
  file: ["M2 2h6l3 3v9H2z", "M8 2v3h3"],
  refresh: ["M13 8a5 5 0 1 1-1.6-3.7", "M13 2v3h-3"],
  copy: ["M5 2h7v9H5z", "M2 5v9h7"],
  check: ["M2 8l3 3 6-7"],
  new: ["M8 2v12", "M2 8h12"],
  sun: ["M11 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0", "M8 1v1m0 12v1M1 8h1m12 0h1M3 3l1 1m8 8 1 1M3 13l1-1m8-8 1-1"],
  moon: ["M14 9A6.2 6.2 0 0 1 7 2a6.2 6.2 0 1 0 7 7Z"],
  image: ["M3 2h10q1 0 1 1v10q0 1-1 1H3q-1 0-1-1V3q0-1 1-1Z", "M2 12l4-4 3 3 2-2 3 3M10 5.5a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0"],
  arrow: ["M2 8h12m-5-5 5 5-5 5"],
  text: ["M3 5V3h10v2M8 3v10m-2 0h4"],
  help: ["M15 8A7 7 0 1 1 1 8a7 7 0 1 1 14 0Z", "M6 6a2 2 0 1 1 3 1.7C8 8.2 8 8.7 8 9.3M8 12h.01"],
  close: ["M3 3l10 10M3 13 13 3"],
  paste: ["M6 3H3v11h10V3h-3M6 2h4v3H6zM6 8h4m-4 3h3"],
  lock: ["M3 7h10v7H3zM5 7V5a3 3 0 1 1 6 0v2M8 10v1"],
  chevron: ["M4 6l4 4 4-4"],
  download: ["M8 2v9m-3.5-3.5L8 11l3.5-3.5M3 13.5h10"],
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
      strokeLinecap="round"
      strokeLinejoin="round"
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
