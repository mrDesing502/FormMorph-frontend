import { describe, expect, it } from "vitest";
import {
  guatemalaDayEnd,
  guatemalaDayStart,
  guatemalaInputToIso,
  isoToGuatemalaInput,
} from "@/lib/guatemala-time";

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

  it("da el inicio y el fin de un día de Guatemala", () => {
    expect(guatemalaDayStart("2026-12-31")).toBe("2026-12-31T06:00:00.000Z");
    expect(guatemalaDayEnd("2026-12-31")).toBe("2027-01-01T05:59:59.999Z");
    for (const value of ["", "2026-02-30", "2026-1-5", "2026-01-15T10:00"]) {
      expect(guatemalaDayStart(value)).toBeNull();
      expect(guatemalaDayEnd(value)).toBeNull();
    }
  });
});
