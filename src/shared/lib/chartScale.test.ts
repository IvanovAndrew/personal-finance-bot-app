import { describe, expect, it } from "vitest";

import { niceScale } from "./chartScale.ts";

describe("niceScale", () => {
    it("rounds 3.8M up to a 0..4M axis", () => {
        const s = niceScale(3_780_000);
        expect(s.max).toBe(4_000_000);
        expect(s.ticks).toEqual([0, 1_000_000, 2_000_000, 3_000_000, 4_000_000]);
    });
    it("never ends below the data", () => {
        for (const v of [1, 7, 99, 1234, 56_789, 13_218_663]) expect(niceScale(v).max).toBeGreaterThanOrEqual(v);
    });
    it("an exact top stays as it is", () => {
        expect(niceScale(4_000_000).max).toBe(4_000_000);
    });
    it("no data still gives a drawable axis", () => {
        expect(niceScale(0).ticks.length).toBeGreaterThan(1);
        expect(niceScale(NaN).max).toBeGreaterThan(0);
    });
    it("uses 2.5 steps for values like 10M", () => {
        expect(niceScale(10_000_000).ticks).toEqual([0, 2_500_000, 5_000_000, 7_500_000, 10_000_000]);
    });
});
