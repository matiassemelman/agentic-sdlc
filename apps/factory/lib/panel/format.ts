// How the panel writes durations and dates. Dates are UTC with a fixed set of month names, so the server's zone and locale never change the page.

export function formatDuration(seconds: number): string {
  if (seconds < 90) return `${Math.round(seconds)} s`;
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} min`;
  if (seconds < 48 * 3600) return `${(seconds / 3600).toFixed(1)} h`;
  return `${Math.round(seconds / 86400)} d`;
}

// The line that says how old the page's data is: "Updated 4 s ago".
export function updatedAgo(seconds: number): string {
  return seconds < 1 ? "Updated just now" : `Updated ${formatDuration(seconds)} ago`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string, options: { year?: boolean } = {}): string {
  const date = new Date(iso);
  const day = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return options.year ? `${day} ${date.getUTCFullYear()}` : day;
}

// An exact time for the run page: "21 Oct 2026, 01:36:38" and the zone's short name ("UTC", "GMT-3").
// The server asks for UTC; the browser asks for the viewer's zone.
export function formatDateTime(iso: string, timeZone = "UTC"): { text: string; zone: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const date = `${Number(part("day"))} ${MONTHS[Number(part("month")) - 1]} ${part("year")}`;
  return { text: `${date}, ${part("hour")}:${part("minute")}:${part("second")}`, zone: part("timeZoneName") };
}
