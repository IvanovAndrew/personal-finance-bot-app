import { describe, expect, it } from "vitest";

import {
    aggregateSubcategories,
    buildCategoryView,
    categoriesWithData,
    categoryTrend,
    resolveActiveCode,
    sameCode,
    toggleMonth,
    uniqueOutcomeCodes,
} from "./categoryAnalytics.ts";
import type {MonthAnalytics} from "../../../domain/analytics.ts";
import type {Category} from "../../../domain/category.ts";
import type {Money} from "../../../entities/money/money.ts";

const cat = (code: string, subs: [string, string][] = []): Category =>
    ({ code, name: code, icon: "", color: "", isPopular: true, subCategories: subs.map(([c, n]) => ({ code: c, name: n })) }) as unknown as Category;
const currency = { name: "AMD", symbol: "֏", format: "C0", isPopular: true };
const money = (amount: number): Money => ({ amount, currency });
const sub = (subCategory: string | null, total: Money) => ({ subCategory, total: money(total) });
const entry = (category: string, total: number, subCategories: { subCategory: string | null; total: number }[] = []) =>
    ({ category, total: money(total), subCategories: subCategories.map((sc) => sub(sc.subCategory, sc.total)) });

const month = (m: string, outcome: MonthAnalytics["outcomeCategories"]): MonthAnalytics =>
    ({ month: m, total: money(0), totalOutcome: money(0), realOutcomeTotal: money(0), totalIncome: money(0), incomeCategories: [], outcomeCategories: outcome });

const food = (total: Money, subs: { subCategory: string | null; total: Money }[] = []) => entry("Food", total, subs);

describe("sameCode", () => {
    it("ignores case, and null never matches", () => {
        expect(sameCode("Food", "fOOD")).toBe(true);
        expect(sameCode("Food", "Pets")).toBe(false);
        expect(sameCode(null, "Food")).toBe(false);
        expect(sameCode(undefined, null)).toBe(false);
    });
});

describe("uniqueOutcomeCodes", () => {
    it("lists each code once, in first-seen order", () => {
        const months = [month("2026-01", [food(1), entry("Pets", 1)]), month("2026-02", [entry("Cafe", 1), food(1)])];
        expect(uniqueOutcomeCodes(months)).toEqual(["Food", "Pets", "Cafe"]);
    });
});

describe("categoriesWithData", () => {
    const all = [cat("Food"), cat("Pets"), cat("Cafe")];
    it("keeps only categories that appear in the data, case-insensitively", () => {
        expect(categoriesWithData(all, ["food", "CAFE"]).map((c) => c.code)).toEqual(["Food", "Cafe"]);
    });
    it("falls back to all categories when none has data", () => {
        expect(categoriesWithData(all, ["Unknown"])).toBe(all);
        expect(categoriesWithData(all, [])).toBe(all);
    });
});

describe("resolveActiveCode", () => {
    it("prefers the selection, then the first available category, then the first code in the data", () => {
        expect(resolveActiveCode("Pets", [cat("Food")], ["Cafe"])).toBe("Pets");
        expect(resolveActiveCode(null, [cat("Food")], ["Cafe"])).toBe("Food");
        expect(resolveActiveCode(null, [], ["Cafe"])).toBe("Cafe");
        expect(resolveActiveCode(null, [], [])).toBeNull();
    });
});

describe("categoryTrend", () => {
    it("matches the category case-insensitively, zero where it is absent, order of the input kept", () => {
        const months = [month("2026-02", [food(20)]), month("2026-01", [entry("food", 10)]), month("2026-03", [])];
        expect(categoryTrend(months, "FOOD").map((p) => [p.monthStr, p.total])).toEqual([["2026-02", 20], ["2026-01", 10], ["2026-03", 0]]);
    });
    it("is all zeros for an unknown or missing category", () => {
        expect(categoryTrend([month("2026-01", [food(5)])], null)[0].total).toBe(0);
    });
});

describe("aggregateSubcategories", () => {
    const names: Record<string, string> = { groceries: "Продукты", snacks: "Перекусы" };
    const resolve = (code: string | null) => (code ? names[code.toLowerCase()] ?? null : null);
    const points = (subs: { subCategory: string | null; total: number }[]) => [{ monthStr: "2026-01", total: 100, subCategories: subs.map((sc) => sub(sc.subCategory, sc.total)) }];

    it("merges the same subcategory across months and case variants, biggest first", () => {
        const pts = [
            { monthStr: "2026-01", total: 0, subCategories: [sub("Snacks", money(10)), sub("Groceries", money(30))] },
            { monthStr: "2026-02", total: 0, subCategories: [sub("GROCERIES", money(5))] },
        ];
        const rows = aggregateSubcategories(pts, resolve, 100);
        expect(rows.map((r) => [r.name, r.total])).toEqual([["Продукты", 35], ["Перекусы", 10]]);
    });

    it("puts null, empty and missing subcategories into one 'other' row", () => {
        const rows = aggregateSubcategories(points([{ subCategory: null, total: money(4) }, { subCategory: "", total: money(6) }]), resolve, 10);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ name: "other", total: 10 });
    });

    it('uses "other" as the name when the subcategory is not in the catalogue', () => {
        expect(aggregateSubcategories(points([{ subCategory: "Zzz", total: money(1) }]), resolve, money(1))[0].name).toBe("other");
    });

    it("shares are relative to the denominator (0 when it is 0)", () => {
        const rows = aggregateSubcategories(points([{ subCategory: "Snacks", total: money(25) }]), resolve, money(100));
        expect(rows[0].share).toBe(0.25);
        expect(aggregateSubcategories(points([{ subCategory: "Snacks", total: money(25) }]), resolve, money(0))[0].share).toBe(0);
    });
});

describe("buildCategoryView", () => {
    const categories = [cat("Food", [["Groceries", "Продукты"], ["Snacks", "Перекусы"]]), cat("Pets")];
    const months = [
        month("2026-01", [food(money(100), [{ subCategory: "Groceries", total: money(60) }, { subCategory: "Snacks", total: money(40) }])]),
        month("2026-02", [food(money(50), [{ subCategory: "Groceries", total: money(50) }])]),
    ];

    it("without a month: the whole period", () => {
        const v = buildCategoryView(months, categories, { categoryCode: null, monthStr: null });
        expect(v.activeCode).toBe("Food");
        expect(v.grandTotal).toBe(150);
        expect(v.activeTotal).toBe(150);
        expect(v.selectedIndex).toBe(-1);
        expect(v.subcategories.map((s) => [s.name, s.total])).toEqual([["Продукты", 110], ["Перекусы", 40]]);
    });

    it("with a month: the list and the total narrow to it, the grand total does not", () => {
        const v = buildCategoryView(months, categories, { categoryCode: "Food", monthStr: "2026-02" });
        expect(v.grandTotal).toBe(150);
        expect(v.activeTotal).toBe(50);
        expect(v.selectedIndex).toBe(1);
        expect(v.subcategories.map((s) => [s.name, s.total, s.share])).toEqual([["Продукты", 50, 1]]);
    });

    it("a month that is not in the data selects nothing and empties the scope", () => {
        const v = buildCategoryView(months, categories, { categoryCode: "Food", monthStr: "2026-09" });
        expect(v.selectedIndex).toBe(-1);
        expect(v.activeTotal).toBe(0);
        expect(v.subcategories).toEqual([]);
    });

    it("shares are relative to the category total, not to the listed rows (documented behaviour)", () => {
        const m = [month("2026-01", [food(money(100), [{ subCategory: "Snacks", total: money(40) }])])];
        const v = buildCategoryView(m, categories, { categoryCode: "Food", monthStr: null });
        expect(v.subcategories[0].share).toBe(0.4);
    });

    it("no data at all", () => {
        const v = buildCategoryView([], categories, { categoryCode: null, monthStr: null });
        expect(v).toMatchObject({ activeCode: "Food", grandTotal: 0, activeTotal: 0, trend: [], subcategories: [] });
    });
});

describe("toggleMonth", () => {
    it("selects, switches and clears", () => {
        expect(toggleMonth(null, "2026-01")).toBe("2026-01");
        expect(toggleMonth("2026-01", "2026-02")).toBe("2026-02");
        expect(toggleMonth("2026-02", "2026-02")).toBeNull();
    });
});
