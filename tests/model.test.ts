import { describe, it, expect } from "vitest";
import {
  day,
  entries,
  updated,
  stamp,
  countdown,
  quotes,
  dailyQuote,
  shift,
} from "../src/model";
import { off, usda } from "../api/food-search";
describe("journal dates", () => {
  it("handles midnight, DST and leap days", () => {
    expect(day(new Date("2026-01-01T01:00Z"), "America/New_York")).toBe(
      "2025-12-31",
    );
    expect(stamp("2026-07-01", "08:00", "America/New_York")).toBe(
      "2026-07-01T12:00:00.000Z",
    );
    expect(() => stamp("2026-03-08", "02:30", "America/New_York")).toThrow();
    expect(shift("2024-03-01", -1)).toBe("2024-02-29");
    expect(countdown("2026-03-07", "2026-03-09")).toBe(2);
  });
  it("filters by the selected zone", () => {
    expect(
      entries(
        [{ id: "1", logged_at: "2026-01-01T01:00Z" }],
        "2025-12-31",
        "America/New_York",
      ),
    ).toHaveLength(1);
  });
});
it("rotates a collection of at least sixty unique quotes", () => {
  expect(new Set(quotes).size).toBeGreaterThanOrEqual(60);
  expect(dailyQuote("2026-01-01", "Ada")).toEqual(
    dailyQuote("2026-01-01", "Ada"),
  );
  expect(dailyQuote("2026-01-02", "Ada")).not.toEqual(
    dailyQuote("2026-01-01", "Ada"),
  );
});
it("replaces and removes only the selected record", () => {
  const a = { id: "x", amount_ml: 200 };
  const b = { id: "y", amount_ml: 125 };
  expect(updated([a, b], "x", { ...a, amount_ml: 250 })).toEqual([
    b,
    { ...a, amount_ml: 250 },
  ]);
  expect(updated([a, b], "x")).toEqual([b]);
});
it("retains reported zero and unknown nutrition separately", () => {
  expect(
    off({ product_name: "Tea", nutriments: { "energy-kcal_100g": 0 } })
      .nutrition,
  ).toMatchObject({ kcal: 0 });
  expect(
    usda({ description: "Food", foodNutrients: [] }).nutrition.kcal,
  ).toBeUndefined();
});
