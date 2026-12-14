import type { CellState } from "../lib/panel/project";

// One shape per state, 16 px, named for screen readers. A rejected run uses the failed shape.
const SHAPES: Record<CellState, { label: string; body: React.ReactNode }> = {
  "not-reached": { label: "Not reached", body: <circle cx="8" cy="8" r="2" fill="#BFC6CB" /> },
  "not-needed": { label: "Not needed", body: <path d="M3 8h10" stroke="#5B6770" strokeWidth="2" /> },
  running: {
    label: "Running",
    body: (
      <>
        <circle cx="8" cy="8" r="5.8" fill="none" stroke="#1F6FB2" strokeWidth="2.4" />
        <circle cx="8" cy="8" r="2" fill="#1F6FB2" />
      </>
    ),
  },
  passed: {
    label: "Passed",
    body: (
      <>
        <circle cx="8" cy="8" r="7" fill="#16202A" />
        <path d="M4.6 8.3l2.3 2.2 4.5-5" fill="none" stroke="#fff" strokeWidth="1.8" />
      </>
    ),
  },
  waiting: {
    label: "Waiting",
    body: (
      <>
        <rect x="1" y="1" width="14" height="14" fill="#F2A900" />
        <path d="M6 4.5v7M10 4.5v7" stroke="#16202A" strokeWidth="2" />
      </>
    ),
  },
  parked: {
    label: "Parked",
    body: (
      <>
        <rect x="1.8" y="1.8" width="12.4" height="12.4" fill="none" stroke="#5B6770" strokeWidth="1.6" />
        <path d="M6 4.8v6.4M10 4.8v6.4" stroke="#5B6770" strokeWidth="1.8" />
      </>
    ),
  },
  failed: {
    label: "Failed",
    body: (
      <>
        <path d="M8 .8l7.2 7.2L8 15.2.8 8z" fill="#C8321E" />
        <path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6" stroke="#fff" strokeWidth="1.7" />
      </>
    ),
  },
  rejected: {
    label: "Rejected",
    body: (
      <>
        <path d="M8 .8l7.2 7.2L8 15.2.8 8z" fill="#C8321E" />
        <path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6" stroke="#fff" strokeWidth="1.7" />
      </>
    ),
  },
  cut: {
    label: "Cut",
    body: <circle cx="8" cy="8" r="6.2" fill="none" stroke="#5B6770" strokeWidth="1.6" strokeDasharray="2.6 2.2" />,
  },
};

export const stateLabel = (state: CellState) => SHAPES[state].label;

export function Shape({ state }: { state: CellState }) {
  return (
    <svg className="shape" viewBox="0 0 16 16" width="16" height="16" role="img" aria-label={SHAPES[state].label}>
      {SHAPES[state].body}
    </svg>
  );
}
