import { type Amounts, countedOutcomeCategories, type MonthMode, monthValues, periodTotals, sortMonths } from "../../../domain/analyticUtils.ts";
import type {MonthAnalytics} from "../../../domain/analytics.ts";
import {addMoney, type Money} from "../../../entities/money/money.ts";
import type {Category} from "../../../entities/category/category.ts";

// Selectors of the monthly screen. No React, no formatting for display.

export interface MonthPoint extends Amounts {
    monthStr: string;
}

export interface MonthView {
    /** Months, ascending. */
    sortedMonths: MonthAnalytics[];
    /** Over the whole period. */
    totals: Amounts & { net: number };
    /** One point per month, ascending: what the chart draws. */
    points: MonthPoint[];
    /** Index of the month in the details card: the selected one, or the latest. -1 when there are no months. */
    activeIndex: number;
    activeMonth: MonthAnalytics | undefined;
    activeValues: Amounts;
}

/** Index of the selected month in `sortedMonths`. No selection (null), or a month that is not there: the latest. */
export const resolveActiveIndex = (sortedMonths: { month: string }[], selectedMonth: string | null): number => {
    const index = selectedMonth ? sortedMonths.findIndex((m) => m.month === selectedMonth) : -1;
    return index >= 0 ? index : sortedMonths.length - 1;
};

/** The month `delta` steps away from the active one, stopping at both ends. */
export const shiftMonth = (sortedMonths: { month: string }[], selectedMonth: string | null, delta: number): string | null => {
    if (sortedMonths.length === 0) return null;
    const target = Math.min(Math.max(resolveActiveIndex(sortedMonths, selectedMonth) + delta, 0), sortedMonths.length - 1);
    return sortedMonths[target].month;
};

export const buildMonthView = (months: MonthAnalytics[], mode: MonthMode, selectedMonth: string | null): MonthView => {
    const sortedMonths = sortMonths(months);
    const activeIndex = resolveActiveIndex(sortedMonths, selectedMonth);
    const activeMonth = sortedMonths[activeIndex];

    return {
        sortedMonths,
        totals: periodTotals(months, mode),
        points: sortedMonths.map((m) => ({ monthStr: m.month, ...monthValues(m, mode) })),
        activeIndex,
        activeMonth,
        activeValues: activeMonth ? monthValues(activeMonth, mode) : { income: 0, outcome: 0 },
    };
};

/** Percent change from `previous` to `current`, rounded. null when there is nothing to compare with (no previous month, or it was 0). */
export const percentChange = (current: number, previous: number | null | undefined): number | null => {
    if (previous === null || previous === undefined || previous === 0) return null;
    return Math.round(((current - previous) / Math.abs(previous)) * 100);
};

export interface MonthComparison {
    /** The month before the active one ("YYYY-MM"), null when the active month is the first. */
    previousMonth: string | null;
    net: number | null;
    income: number | null;
    outcome: number | null;
}

/** Active month vs the one right before it, in the same mode as the chart (`points` are ascending). */
export const compareWithPreviousMonth = (points: MonthPoint[], activeIndex: number): MonthComparison => {
    const current = points[activeIndex];
    const previous = activeIndex > 0 ? points[activeIndex - 1] : undefined;
    if (!current || !previous) return { previousMonth: null, net: null, income: null, outcome: null };

    return {
        previousMonth: previous.monthStr,
        net: percentChange(current.income - current.outcome, previous.income - previous.outcome),
        income: percentChange(current.income, previous.income),
        outcome: percentChange(current.outcome, previous.outcome),
    };
};

export interface BreakdownItem {
    category: Category;
    total: Money;
    /** 0..1 of the month's counted expenses. */
    share: number;
}

export interface MonthBreakdown {
    total: Money;
    /** The biggest categories, largest first. */
    top: BreakdownItem[];
    /** Everything below the top, merged; null when there is nothing left. */
    other: { total: number; share: number } | null;
}

/** Expense categories of a month in the given mode: the `topN` biggest plus "other". Same filter as the full breakdown sheet. */
export const buildBreakdown = (month: MonthAnalytics, mode: MonthMode, topN = 4): MonthBreakdown => {
    const counted = countedOutcomeCategories(month.outcomeCategories ?? [], mode)
        .filter((c) => c.total.amount > 0)
        .sort((a, b) => b.total.amount - a.total.amount);
    
    const zero = { amount: 0, currency: counted[0]?.total.currency } as Money;
    const total = counted.reduce((acc, c) => addMoney(acc, { amount: c.total.amount, currency: c.total.currency }), zero);
    if (total.amount === 0) return { total: zero, top: [], other: null };

    const rest = counted.slice(topN).reduce((acc, c) => acc + c.total.amount, 0);
    return {
        total: total,
        top: counted.slice(0, topN).map((c) => ({ category: c.category, total: c.total, share: c.total.amount / total.amount })),
        other: rest > 0 ? { total: rest, share: rest / total.amount } : null,
    };
};

/** Average expenses per day: the current month counts only the days that have passed, any other month all its days. */
export const averagePerDay = (outcome: number, monthKey: string, now: Date = new Date()): number => {
    const [year, month] = monthKey.split("-").map(Number);
    const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;
    const days = isCurrent ? now.getDate() : new Date(year, month, 0).getDate();
    return outcome / Math.max(days, 1);
};

/** Share of income that was not spent, in whole percent. null without income. */
export const savingsRate = (income: number, outcome: number): number | null =>
    income > 0 ? Math.round(((income - outcome) / income) * 100) : null;
