import { describe, expect, it } from "vitest";
import { formatLengthSeconds, monthLabel, summaryTitle } from "./format";

describe("visualization format helpers", () => {
  it("formats lengths compactly", () => {
    expect(formatLengthSeconds(45)).toBe("45s");
    expect(formatLengthSeconds(754)).toBe("12m 34s");
    expect(formatLengthSeconds(3723)).toBe("1h 2m");
    expect(formatLengthSeconds(null)).toBe("—");
  });

  it("builds the summary heading from a manually entered name", () => {
    expect(summaryTitle("Juan")).toBe("Juan's Watch History");
    expect(summaryTitle("  maria@gmail.com ")).toBe("maria@gmail.com's Watch History");
    expect(summaryTitle("   ")).toBe("My Watch History");
  });

  it("labels months readably", () => {
    expect(monthLabel("2026-12")).toBe("Dec 2026");
  });
});
