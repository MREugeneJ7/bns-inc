import type { SVGProps } from "react";

const PATHS: Record<string, string> = {
  dashboard: "M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6V10h-6v10Zm0-16v4h6V4h-6Z",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  wallet:
    "M3 8a3 3 0 0 1 3-3h11a1 1 0 0 1 1 1v2M3 8v9a3 3 0 0 0 3 3h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H3Zm13 5h.01",
  target:
    "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 12h.01",
  tag: "M20.6 13.4 12 22l-9-9V4a1 1 0 0 1 1-1h8.6l8 8a1 1 0 0 1 0 2.4ZM7.5 7.5h.01",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  settings:
    "M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M16 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M18 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z",
  trash: "M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-9 0 1 13h8l1-13M10 11v6M14 11v6",
  copy: "M9 9V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-4M5 9h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  close: "M6 6l12 12M18 6 6 18",
  up: "M3 17 9 11l4 4 8-8M21 7v6h-6",
  down: "M3 7l6 6 4-4 8 8M21 17v-6h-6",
  check: "M4 12.5 9 17.5 20 6.5",
  swap: "M7 4 3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8",
  spark: "M12 3l1.9 5.6L19.5 10l-4.3 3.6.9 5.9L12 16.6 7.9 19.5l.9-5.9L4.5 10l5.6-1.4L12 3Z",
  bolt: "M13 2 4 14h6l-1 8 9-12h-6l1-8Z",
  calendar:
    "M4 7h16M8 4v3M16 4v3M5 7h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z",
  filter: "M3 5h18l-7 8v6l-4 2v-8L3 5Z",
  logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11",
  login: "M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M14 17l5-5-5-5M19 12H8",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 1 1 8 0v3",
  shield: "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3Z",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  archive: "M4 7h16v3H4zM6 10v9h12v-9M10 14h4",
  gavel: "M14 4l6 6-3 3-6-6 3-3ZM9 9l6 6-3 3-6-6 3-3ZM4 20l6-6M13 20h7",
  flame: "M12 3c2.5 3.5 6 5.5 6 10a6 6 0 0 1-12 0c0-2.5 1.2-4.6 3-6 .2 1.8 1.2 2.8 2 3 0-3 .2-5 1-7Z",
  pin: "M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Zm0-10m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  eye: "M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6Zm10 0m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, ...props }: { name: string } & SVGProps<SVGSVGElement>) {
  const d = PATHS[name] ?? PATHS.spark;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={d} />
    </svg>
  );
}

export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="yaftaG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="55%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#yaftaG)" />
      <path
        d="M13 17.5h4.2M13 24h8M13 30.5h6"
        stroke="rgba(255,255,255,.85)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M27 32c4.6 0 8-3.3 8-7.6S31.6 17 27 17"
        stroke="rgba(255,255,255,.95)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="34.5" cy="30.5" r="3.5" fill="rgba(255,255,255,.95)" />
    </svg>
  );
}
