import { addDays, parseDateKey, startOfDay, toDateKey } from "./dates.ts";
import type { SavedTransaction, ShopExpenses, DailyExpenses } from "../../../domain/savedTransaction.ts";
import { addMoney, type Money } from "../../../entities/money/money.ts";
import type { Currency } from "../../../entities/money/money.ts";

// Pure logic of the Daily timeline: no React, no network. Everything here is unit-tested.

export const CHUNK_DAYS = 7;

export interface DailyGroup {
    date: Date;
    items: ShopExpenses[];
}

export interface DateRange {
    start: Date;
    end: Date;
}

/**
 * The chunk (up to `days` days) that ends on `cursorEnd`, clamped to `earliest`.
 * Returns null when `cursorEnd` is before the earliest day, i.e. there is nothing left to load.
 */
export const chunkEndingAt = (cursorEnd: Date, earliest: Date, days: number = CHUNK_DAYS): DateRange | null => {
    const end = startOfDay(cursorEnd);
    const min = startOfDay(earliest);
    if (end.getTime() < min.getTime()) return null;

    const start = addDays(end, -(days - 1));
    return { start: start.getTime() < min.getTime() ? min : start, end };
};

/**
 * Where the next chunk ends: the day before this chunk started.
 * The cursor moves with the requested ranges, not with the received data: a week without
 * expenses (empty response) must not make us request the same week again.
 */
export const cursorAfter = (chunk: DateRange): Date => addDays(chunk.start, -1);

export const chunkCacheKey = (currency: string, chunk: DateRange): string =>
    `${currency}|${toDateKey(chunk.start)}|${toDateKey(chunk.end)}`;

const newestFirst = (a: DailyGroup, b: DailyGroup): number => b.date.getTime() - a.date.getTime();

/** API dictionary { "2026-09-19": [...] } -> groups, newest first, with local dates. */
export const mapDailyResponse = (response: DailyExpenses | null | undefined): DailyGroup[] =>
    Object.entries(response ?? {})
        .map(([dateKey, items]) => ({ date: parseDateKey(dateKey), items }))
        .sort(newestFirst);

/** Adds the incoming days, skipping the ones we already have. Keeps the newest-first order. */
export const appendGroups = (current: DailyGroup[], incoming: DailyGroup[]): DailyGroup[] => {
    const known = new Set(current.map((g) => toDateKey(g.date)));
    const fresh = incoming.filter((g) => !known.has(toDateKey(g.date)));
    return fresh.length === 0 ? current : [...current, ...fresh].sort(newestFirst);
};

/**
 * "HH:mm" from an ISO date-time ("2026-12-06T14:32:00"), read from the string itself:
 * going through Date would shift the time by the time zone. null for a date without time or a midnight placeholder.
 */
export const formatTimeLabel = (iso: string | null | undefined): string | null => {
    const match = /T(\d{2}):(\d{2})/.exec(iso ?? "");
    if (!match) return null;
    return match[1] === "00" && match[2] === "00" ? null : `${match[1]}:${match[2]}`;
};

export interface DaySummary {
    total: Money;
    /** Single expenses (not shops) of the day. */
    operations: number;
}

/** Totals of one calendar day. A day that is not in `groups` is an empty day, never another day. */
export const summarizeDay = (groups: DailyGroup[], day: Date, currency: Currency): DaySummary => {
    const key = toDateKey(day);
    const group = groups.find((g) => toDateKey(g.date) === key);
    if (!group) return { total: { amount: 0, currency }, operations: 0 };

    return {
        total: group.items.reduce((acc, shop) => addMoney(acc, shop.total), { amount: 0, currency }),
        operations: group.items.reduce((acc, shop) => acc + shop.positions.length, 0),
    };
};

/**
 * Days that have a shop matching the query (shop, description, amount, or whatever `extraText` returns for an
 * expense, e.g. the category names). A shop is kept whole: its total must stay equal to the sum of what is shown.
 */
export const filterGroups = (
    groups: DailyGroup[],
    query: string,
    extraText: (expense: SavedTransaction) => (string | null | undefined)[] = () => []
): DailyGroup[] => {
    const needle = query.trim().toLowerCase();
    if (!needle) return groups;

    const matches = (value: string | null | undefined): boolean => !!value && value.toLowerCase().includes(needle);

    return groups
        .map((group) => ({
            ...group,
            items: group.items.filter(
                (shop) =>
                    matches(shop.shop) ||
                    shop.positions.some(
                        (e) =>
                            matches(e.shop) ||
                            matches(e.description) ||
                            matches(String(e.amount.amount)) ||
                            extraText(e).some(matches)
                    )
            ),
        }))
        .filter((group) => group.items.length > 0);
};
