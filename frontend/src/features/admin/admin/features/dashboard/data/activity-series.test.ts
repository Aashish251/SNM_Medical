import { describe, expect, it } from "vitest";
import { activitySeries } from "./activity-series";

describe("dashboard activity counts", () => {
  const today = new Date(2026, 0, 3);
  it("counts visits across the year boundary and includes empty months", () => {
    const result = activitySeries(["2025-12-20", "2025-12-25", "2026-01-02", "2024-12-31"], "month", today);
    expect(result).toHaveLength(12);
    expect(result.slice(-2).map(row => row.count)).toEqual([2, 1]);
    expect(result.reduce((n, row) => n + row.count, 0)).toBe(3);
  });
  it("uses recorded drive dates for the last seven calendar days", () => {
    expect(activitySeries(["2025-12-27", "2025-12-28", undefined, "2026-01-03"], "day", today).map(row => row.count))
      .toEqual([1, 0, 0, 0, 0, 0, 1]);
  });
});
