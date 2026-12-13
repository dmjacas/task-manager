import { describe, expect, it } from "vitest";
import { SpanishDateFormatStrategy } from "@/lib/format/date-strategy";

const strategy = new SpanishDateFormatStrategy("es", "America/Bogota");

describe("SpanishDateFormatStrategy", () => {
  it("formats dates as dd-mmm-yy", () => {
    const value = new Date("2026-12-13T19:05:00.000Z");
    expect(strategy.formatDate(value)).toBe("13-dic-26");
  });

  it("formats time as hh:mm in 24h", () => {
    const value = new Date("2026-12-13T19:05:00.000Z"); // 14:05 in Bogotá
    expect(strategy.formatTime(value)).toBe("14:05");
  });

  it("handles January and September abbreviations", () => {
    expect(strategy.formatDate(new Date("2026-01-02T15:00:00.000Z"))).toBe("02-ene-26");
    expect(strategy.formatDate(new Date("2026-09-30T15:00:00.000Z"))).toBe("30-sep-26");
  });

  it("pads single-digit days and hours", () => {
    expect(strategy.formatDate(new Date("2026-03-05T15:00:00.000Z"))).toBe("05-mar-26");
    expect(strategy.formatTime(new Date("2026-03-05T14:07:00.000Z"))).toBe("09:07");
  });

  it("keeps a stable value for invalid dates", () => {
    expect(strategy.formatDate(new Date("nope"))).toBe("—");
    expect(strategy.formatTime(new Date("nope"))).toBe("—");
  });
});
