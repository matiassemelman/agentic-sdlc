import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatDuration, updatedAgo } from "./format";

describe("formatDuration", () => {
  it("writes seconds under 90 s", () => {
    expect(formatDuration(0)).toBe("0 s");
    expect(formatDuration(23)).toBe("23 s");
    expect(formatDuration(89)).toBe("89 s");
  });

  it("writes minutes from 90 s up to 90 min", () => {
    expect(formatDuration(90)).toBe("2 min");
    expect(formatDuration(376)).toBe("6 min");
    expect(formatDuration(89 * 60)).toBe("89 min");
  });

  it("writes hours with one decimal from 90 min up to 48 h", () => {
    expect(formatDuration(90 * 60)).toBe("1.5 h");
    expect(formatDuration(40219)).toBe("11.2 h");
    expect(formatDuration(48 * 3600 - 1)).toBe("48.0 h");
  });

  it("writes days from 48 h", () => {
    expect(formatDuration(48 * 3600)).toBe("2 d");
    expect(formatDuration(54 * 86400 + 6800)).toBe("54 d");
  });
});

describe("formatDate", () => {
  it("writes day and short month in UTC", () => {
    expect(formatDate("2026-10-21T16:45:00Z")).toBe("21 Oct");
    expect(formatDate("2026-09-05T00:00:00Z")).toBe("5 Sep");
  });

  it("reads the UTC day, not the server's", () => {
    expect(formatDate("2026-12-31T23:59:59Z")).toBe("31 Dec");
    expect(formatDate("2027-01-01T00:00:00Z")).toBe("1 Jan");
  });

  it("adds the year on request", () => {
    expect(formatDate("2026-12-14T18:38:29Z", { year: true })).toBe("14 Dec 2026");
  });
});

describe("formatDateTime", () => {
  it("writes the time in UTC and says UTC unless a zone is asked for", () => {
    expect(formatDateTime("2026-10-21T01:36:38Z")).toEqual({ text: "21 Oct 2026, 01:36:38", zone: "UTC" });
  });

  it("writes midnight as 00, not 24", () => {
    expect(formatDateTime("2026-12-31T00:05:09Z").text).toBe("31 Dec 2026, 00:05:09");
  });

  it("writes the viewer's zone, with the day it falls on there", () => {
    expect(formatDateTime("2026-10-21T01:36:38Z", "America/Argentina/Buenos_Aires")).toEqual({ text: "20 Oct 2026, 22:36:38", zone: "GMT-3" });
  });
});

describe("updatedAgo", () => {
  it("says how old the data is", () => {
    expect(updatedAgo(4)).toBe("Updated 4 s ago");
    expect(updatedAgo(150)).toBe("Updated 3 min ago");
  });

  it("says 'just now' under a second", () => {
    expect(updatedAgo(0)).toBe("Updated just now");
    expect(updatedAgo(0.4)).toBe("Updated just now");
  });
});
