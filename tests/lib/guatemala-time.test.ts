import { describe, expect, it } from "vitest";
import { guatemalaInputToIso, isoToGuatemalaInput } from "@/lib/guatemala-time";

describe("hora de Guatemala", () => {
  it("convierte en ambos sentidos con UTC−6 todo el año", () => {
    expect(guatemalaInputToIso("2026-01-15T08:30")).toBe(
      "2026-01-15T14:30:00.000Z",
    );
    expect(guatemalaInputToIso("2026-07-15T08:30")).toBe(
      "2026-07-15T14:30:00.000Z",
    );
    expect(isoToGuatemalaInput("2026-01-15T14:30:00.000Z")).toBe(
      "2026-01-15T08:30",
    );
  });

  it("cruza de día y de año", () => {
    expect(guatemalaInputToIso("2026-12-31T23:00")).toBe(
      "2027-01-01T05:00:00.000Z",
    );
    expect(isoToGuatemalaInput("2027-01-01T05:00:00+00:00")).toBe(
      "2026-12-31T23:00",
    );
  });

  it("rechaza lo incompleto o inexistente", () => {
    for (const value of [
      "",
      "2026-01-15",
      "2026-02-30T10:00",
      "2026-13-01T10:00",
    ]) {
      expect(guatemalaInputToIso(value)).toBeNull();
    }
    expect(isoToGuatemalaInput("nada")).toBe("");
  });
});
