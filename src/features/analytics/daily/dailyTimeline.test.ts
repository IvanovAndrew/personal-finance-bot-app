import { describe, expect, it } from "vitest";

import { parseDateKey, toDateKey } from "./dates.ts";
import { appendGroups, chunkCacheKey, chunkEndingAt, cursorAfter, type DailyGroup, filterGroups, formatTimeLabel, mapDailyResponse, summarizeDay } from "./dailyTimeline.ts";
import type { Currency, Money } from "../../../entities/money/money.ts";
import type { SavedTransaction, ShopExpenses, DailyExpenses } from "../../../domain/savedTransaction.ts";
import type { Category } from "../../../domain/category.ts";

const d = parseDateKey;
const key = toDateKey;
const currency: Currency = { name: "AMD", symbol: "֏", format: "С0", isPopular: true };
const money = (amount: number): Money => ({ amount, currency });
const category: Category = { code: "food", name: "Food", icon: "", color: "", isPopular: true, subCategories: [] };
const group = (date: string): DailyGroup => ({ date: d(date), items: [] });

describe("chunkEndingAt", () => {
    it("returns a full 7-day chunk ending on the cursor", () => {
        const c = chunkEndingAt(d("2026-09-20"), d("2022-01-01"))!;
        expect([key(c.start), key(c.end)]).toEqual(["2026-09-14", "2026-09-20"]);
    });

    it("clamps the start to the earliest day", () => {
        const c = chunkEndingAt(d("2022-01-04"), d("2022-01-01"))!;
        expect([key(c.start), key(c.end)]).toEqual(["2022-01-01", "2022-01-04"]);
    });

    it("gives a one-day chunk when the cursor is exactly the earliest day", () => {
        const c = chunkEndingAt(d("2022-01-01"), d("2022-01-01"))!;
        expect([key(c.start), key(c.end)]).toEqual(["2022-01-01", "2022-01-01"]);
    });

    it("returns null when the cursor is before the earliest day", () => {
        expect(chunkEndingAt(d("2021-12-31"), d("2022-01-01"))).toBeNull();
    });

    it("ignores the time of day of the cursor", () => {
        const c = chunkEndingAt(new Date(2026, 8, 20, 23, 59), d("2022-01-01"))!;
        expect(key(c.end)).toBe("2026-09-20");
    });

    it("walking back from any day to the earliest covers every day exactly once and terminates", () => {
        for (const [anchor, earliest] of [["2026-09-20", "2026-08-01"], ["2026-03-30", "2026-02-20"], ["2026-11-02", "2026-10-01"], ["2022-01-05", "2022-01-01"]]) {
            const days: string[] = [];
            let cursor = d(anchor);
            for (let guard = 0; guard < 1000; guard++) {
                const chunk = chunkEndingAt(cursor, d(earliest));
                if (!chunk) break;
                for (let t = new Date(chunk.start); t <= chunk.end; t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)) days.push(key(t));
                cursor = cursorAfter(chunk);
            }
            const expected: string[] = [];
            for (let t = d(earliest); t <= d(anchor); t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)) expected.push(key(t));
            expect(days.slice().sort()).toEqual(expected);
            expect(new Set(days).size).toBe(days.length);
        }
    });
});

describe("cursorAfter", () => {
    it("is the day before the chunk started, whatever the response contained", () => {
        expect(key(cursorAfter({ start: d("2026-09-14"), end: d("2026-09-20") }))).toBe("2026-09-13");
    });
});

describe("mapDailyResponse", () => {
    it("sorts newest first and uses local dates", () => {
        const response: DailyExpenses = { "2026-09-17": [], "2026-09-19": [], "2026-09-18": [] };
        const groups = mapDailyResponse(response);
        expect(groups.map((g) => key(g.date))).toEqual(["2026-09-19", "2026-09-18", "2026-09-17"]);
        expect(groups[0].date.getHours()).toBe(0);
    });

    it("copes with an empty or missing response", () => {
        expect(mapDailyResponse({})).toEqual([]);
        expect(mapDailyResponse(null)).toEqual([]);
        expect(mapDailyResponse(undefined)).toEqual([]);
    });
});

describe("appendGroups", () => {
    it("appends older days and keeps the order", () => {
        const r = appendGroups([group("2026-09-19"), group("2026-09-18")], [group("2026-09-16"), group("2026-09-17")]);
        expect(r.map((g) => key(g.date))).toEqual(["2026-09-19", "2026-09-18", "2026-09-17", "2026-09-16"]);
    });

    it("skips days that are already there", () => {
        const current = [group("2026-09-19")];
        expect(appendGroups(current, [group("2026-09-19")])).toBe(current);
    });
});

describe("chunkCacheKey", () => {
    it("depends on currency and range", () => {
        const r = { start: d("2026-09-14"), end: d("2026-09-20") };
        expect(chunkCacheKey("AMD", r)).toBe("AMD|2026-09-14|2026-09-20");
        expect(chunkCacheKey("RUR", r)).not.toBe(chunkCacheKey("AMD", r));
    });
});

describe("formatTimeLabel", () => {
    it("takes the time from the string without time zone shifts", () => {
        expect(formatTimeLabel("2026-12-06T14:32:00")).toBe("14:32");
        expect(formatTimeLabel("2026-12-06T14:32:00+04:00")).toBe("14:32");
    });
    it("is null for a plain date, a midnight placeholder, or nothing", () => {
        expect(formatTimeLabel("2026-12-06")).toBeNull();
        expect(formatTimeLabel("2026-12-06T00:00:00")).toBeNull();
        expect(formatTimeLabel(undefined)).toBeNull();
    });
});

describe("summarizeDay and filterGroups", () => {
    const exp = (shop: string, amount: number, description: string | null = null): SavedTransaction =>
        ({ isOutcome: true, date: "2026-12-07T10:00:00", category, shop, description, amount: money(amount) });
    const shop = (name: string, ...expenses: SavedTransaction[]): ShopExpenses =>
        ({ shop: name, date: "2026-12-07T10:00:00", total: money(expenses.reduce((a, e) => a + e.amount.amount, 0)), positions: expenses });
    const groups: DailyGroup[] = [
        { date: new Date(2026, 11, 7), items: [shop("Nemo", exp("Nemo", 1000), exp("Nemo", 500, "coffee")), shop("OST Bistro", exp("OST Bistro", 2000))] },
        { date: new Date(2026, 11, 5), items: [shop("Zoya", exp("Zoya", 2140))] },
    ];

    it("sums the day and counts single expenses", () => {
        expect(summarizeDay(groups, new Date(2026, 11, 7), currency)).toEqual({ total: money(3500), operations: 3 });
    });
    it("a day without data is empty, not the nearest day", () => {
        expect(summarizeDay(groups, new Date(2026, 11, 6), currency)).toEqual({ total: money(0), operations: 0 });
        expect(summarizeDay([], new Date(2026, 11, 6), currency)).toEqual({ total: money(0), operations: 0 });
    });
    it("an empty query returns the same groups", () => {
        expect(filterGroups(groups, "  ")).toBe(groups);
    });
    it("matches shop, description and amount, case-insensitively, dropping empty days", () => {
        expect(filterGroups(groups, "ZOYA").map((g) => g.items.length)).toEqual([1]);
        expect(filterGroups(groups, "coffee")[0].items.map((s) => s.shop)).toEqual(["Nemo"]);
        expect(filterGroups(groups, "2140")[0].date).toEqual(new Date(2026, 11, 5));
    });
    it("keeps a matching shop whole so its total still adds up", () => {
        expect(filterGroups(groups, "coffee")[0].items[0].positions).toHaveLength(2);
    });
    it("searches what the caller adds, e.g. category names", () => {
        expect(filterGroups(groups, "Groceries", () => ["Groceries"])).toHaveLength(2);
        expect(filterGroups(groups, "Groceries")).toHaveLength(0);
    });
});
