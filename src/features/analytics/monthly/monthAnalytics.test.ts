import { describe, expect, it } from "vitest";

import { averagePerDay, buildBreakdown, buildMonthView, compareWithPreviousMonth, percentChange, resolveActiveIndex, savingsRate, shiftMonth } from "./monthAnalytics.ts";
import type {MonthAnalytics} from "../../../domain/analytics.ts";
import type {Money} from "../../../entities/money/money.ts";

const currency = { name: "AMD", symbol: "֏", format: "C0", isPopular: true };
const money = (amount: number): Money => ({ amount, currency });
const m = (month: string, income: number, outcome: number): MonthAnalytics =>
    ({ month, total: money(0), totalIncome: money(income), totalOutcome: money(outcome), realOutcomeTotal: money(0), incomeCategories: [], outcomeCategories: [] });
const sorted = [{ month: "2026-01" }, { month: "2026-02" }, { month: "2026-03" }];

describe("resolveActiveIndex", () => {
    it("no selection means the latest month", () => {
        expect(resolveActiveIndex(sorted, null)).toBe(2);
    });
    it("a selected month is found by its key", () => {
        expect(resolveActiveIndex(sorted, "2026-01")).toBe(0);
    });
    it("a selected month that is not in the data falls back to the latest", () => {
        expect(resolveActiveIndex(sorted, "2025-12")).toBe(2);
    });
    it("no months: -1", () => {
        expect(resolveActiveIndex([], null)).toBe(-1);
    });
});

describe("shiftMonth", () => {
    it("moves by one and stops at both ends", () => {
        expect(shiftMonth(sorted, "2026-02", -1)).toBe("2026-01");
        expect(shiftMonth(sorted, "2026-02", 1)).toBe("2026-03");
        expect(shiftMonth(sorted, "2026-01", -1)).toBe("2026-01");
        expect(shiftMonth(sorted, "2026-03", 1)).toBe("2026-03");
    });
    it("starts from the latest when nothing is selected", () => {
        expect(shiftMonth(sorted, null, -1)).toBe("2026-02");
    });
    it("is null without months", () => {
        expect(shiftMonth([], null, 1)).toBeNull();
    });
});

describe("buildMonthView", () => {
    const months = [m("2026-03", 300, 100), m("2026-01", 100, 10), m("2026-02", 200, 50)];

    it("sorts the months, totals over the period, latest month active by default", () => {
        const v = buildMonthView(months, "total", null);
        expect(v.sortedMonths.map((x) => x.month)).toEqual(["2026-01", "2026-02", "2026-03"]);
        expect(v.points.map((p) => [p.monthStr, p.income, p.outcome])).toEqual([["2026-01", 100, 10], ["2026-02", 200, 50], ["2026-03", 300, 100]]);
        expect(v.totals).toEqual({ income: 600, outcome: 160, net: 440 });
        expect(v.activeIndex).toBe(2);
        expect(v.activeValues).toEqual({ income: 300, outcome: 100 });
    });

    it("follows the selected month", () => {
        const v = buildMonthView(months, "total", "2026-01");
        expect(v.activeIndex).toBe(0);
        expect(v.activeMonth?.month).toBe("2026-01");
        expect(v.activeValues).toEqual({ income: 100, outcome: 10 });
    });

    it("when the data changes and the selected month is gone, the latest one is shown (the old code kept the index)", () => {
        const other = [m("2026-04", 1, 1), m("2026-05", 2, 2)];
        expect(buildMonthView(other, "total", "2026-01").activeMonth?.month).toBe("2026-05");
    });

    it("no months: zeros, nothing active", () => {
        const v = buildMonthView([], "real", null);
        expect(v).toMatchObject({ points: [], activeIndex: -1, activeMonth: undefined, activeValues: { income: 0, outcome: 0 }, totals: { income: 0, outcome: 0, net: 0 } });
    });
});

describe("percentChange", () => {
    it("rounds the change against the previous value", () => {
        expect(percentChange(115, 100)).toBe(15);
        expect(percentChange(92, 100)).toBe(-8);
    });
    it("a negative previous value still reads as improvement when it grows", () => {
        expect(percentChange(-50, -100)).toBe(50);
    });
    it("nothing to compare with: null", () => {
        expect(percentChange(10, 0)).toBeNull();
        expect(percentChange(10, null)).toBeNull();
        expect(percentChange(10, undefined)).toBeNull();
    });
});

describe("compareWithPreviousMonth", () => {
    const points = [
        { monthStr: "2026-10", income: 100, outcome: 80 },
        { monthStr: "2026-11", income: 200, outcome: 100 },
        { monthStr: "2026-12", income: 210, outcome: 92 },
    ];
    it("compares income, expenses and net with the month before", () => {
        expect(compareWithPreviousMonth(points, 2)).toEqual({ previousMonth: "2026-11", net: 18, income: 5, outcome: -8 });
    });
    it("the first month has no comparison", () => {
        expect(compareWithPreviousMonth(points, 0)).toEqual({ previousMonth: null, net: null, income: null, outcome: null });
        expect(compareWithPreviousMonth([], -1).net).toBeNull();
    });
});

describe("buildBreakdown", () => {
    const cat = (category: string, total: number) => ({ category, total: money(total), subCategories: [] });
    const month = { ...m("2026-12", 0, 0), outcomeCategories: [cat("food", 50), cat("home", 30), cat("fun", 10), cat("car", 5), cat("misc", 3), cat("gifts", 2)] };

    it("top categories largest first, the rest merged into other", () => {
        const b = buildBreakdown(month, "total");
        expect(b.total).toBe(100);
        expect(b.top.map((t) => t.category)).toEqual(["food", "home", "fun", "car"]);
        expect(b.top[0].share).toBeCloseTo(0.5);
        expect(b.other).toEqual({ total: 5, share: 0.05 });
    });
    it("no other when everything fits", () => {
        expect(buildBreakdown(month, "total", 6).other).toBeNull();
    });
    it("an empty month is an empty breakdown", () => {
        expect(buildBreakdown(m("2026-12", 0, 0), "total")).toEqual({ total: 0, top: [], other: null });
    });
});

describe("averagePerDay and savingsRate", () => {
    it("a finished month is divided by all its days", () => {
        expect(averagePerDay(3100, "2026-10", new Date(2026, 11, 8))).toBe(100);
    });
    it("the current month only by the days that have passed", () => {
        expect(averagePerDay(800, "2026-12", new Date(2026, 11, 8))).toBe(100);
    });
    it("savings rate is whole percent of income, null without income", () => {
        expect(savingsRate(1000, 850)).toBe(15);
        expect(savingsRate(1000, 1200)).toBe(-20);
        expect(savingsRate(0, 10)).toBeNull();
    });
});
