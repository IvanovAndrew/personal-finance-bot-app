import {
    Calendar,
    Check,
    ChevronDown,
    Loader2,
    Search,
    SlidersHorizontal,
} from "lucide-react";
import { type CSSProperties, type FC, useCallback, useMemo, useState } from "react";

import { theme } from "../../../App.styles.ts";
import { useLoadMoreSentinel } from "../../../hooks/useLoadMoreSentinel.ts";
import type { Category, Currency } from "../../../types/finance.ts";
import { toDateKey } from "../../../utils/dates.ts";
import { Amount } from "../../Amount.tsx";
import { Card } from "../../../shared/ui/Card.tsx";
import { ErrorData } from "../../../shared/ui/Error.tsx";
import { ExportSheet } from "../../ExportSheet.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { DaySection } from "./DaySection.tsx";
import type { DailyTimeline } from "./useDailyTimeline.ts";

interface TransactionsGridProps {
    timeline: DailyTimeline;
    currency: Currency;
    categories?: Category[];
    /** The day selected in the header; the summary card & export sheet start from it. */
    anchorDate: Date;
    /** Optional daily spending limit used to display limit status in the top summary card. */
    dailyLimit?: number;
}

type TypeFilter = "all" | "expenses" | "income";

const formatDayWithWeekday = (date: Date): string => {
    const monthDay = date.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
    });
    const weekday = date.toLocaleDateString("en-US", {
        weekday: "long",
    });
    return `${monthDay}, ${weekday}`;
};

/** The Daily tab: day summary card, search & filters, and grouped daily timeline. */
export const TransactionsGrid: FC<TransactionsGridProps> = ({
                                                                timeline,
                                                                currency,
                                                                categories = [],
                                                                anchorDate,
                                                                dailyLimit,
                                                            }) => {
    const { groups, isLoading, isLoadingMore, hasMore, error, loadMore, retry } = timeline;

    const [isExportOpen, setIsExportOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

    const closeExport = useCallback(() => setIsExportOpen(false), []);

    // Summary stats for the selected anchorDate (falls back to the latest loaded day if exact date is absent)
    const anchorSummary = useMemo(() => {
        const anchorKey = toDateKey(anchorDate);
        const matchedGroup =
            groups.find((g) => toDateKey(g.date) === anchorKey) ?? groups[0] ?? null;

        if (!matchedGroup) {
            return {
                date: anchorDate,
                total: 0,
                operationsCount: 0,
            };
        }

        const total = matchedGroup.items.reduce((sum, shop) => sum + shop.total, 0);
        const operationsCount = matchedGroup.items.reduce(
            (sum, shop) => sum + Math.max(shop.expenses.length, 1),
            0
        );

        return {
            date: matchedGroup.date,
            total,
            operationsCount,
        };
    }, [groups, anchorDate]);

    // Filter groups by search query and transaction type
    const filteredGroups = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        // Daily timeline currently holds outcome records
        if (typeFilter === "income") {
            return [];
        }

        if (!query) {
            return groups;
        }

        return groups
            .map((group) => {
                const matchingShops = group.items.filter((shop) => {
                    if (shop.shop.toLowerCase().includes(query)) return true;
                    return shop.expenses.some(
                        (exp) =>
                            exp.description?.toLowerCase().includes(query) ||
                            exp.category?.toLowerCase().includes(query) ||
                            exp.subCategory?.toLowerCase().includes(query)
                    );
                });

                return {
                    ...group,
                    items: matchingShops,
                };
            })
            .filter((group) => group.items.length > 0);
    }, [groups, searchQuery, typeFilter]);

    const isEmpty = groups.length === 0;
    const isFilteredEmpty = !isEmpty && filteredGroups.length === 0;

    const sentinelRef = useLoadMoreSentinel({
        enabled: hasMore && !isLoading && !isLoadingMore && !error && !isEmpty,
        onLoadMore: loadMore,
        rearmKey: groups.length,
    });

    if (isLoading && isEmpty) return <LoadingData text="Loading expenses..." />;
    if (error?.phase === "initial") return <ErrorData error={error.message} onRetry={retry} />;

    const hasDailyLimit = typeof dailyLimit === "number" && dailyLimit > 0;
    const limitDelta = hasDailyLimit ? dailyLimit - anchorSummary.total : 0;
    const isWithinLimit = limitDelta >= 0;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* 1. Selected day summary card */}
            <Card
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: 16,
                    textAlign: "left",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                    }}
                >
                    <span style={{ fontSize: 17, fontWeight: 700, color: theme.colors.textPrimary }}>
                        {formatDayWithWeekday(anchorSummary.date)}
                    </span>
                    <Amount
                        value={anchorSummary.total}
                        currency={currency}
                        fontSize={18}
                        fontWeight={700}
                        color={theme.colors.textPrimary}
                    />
                </div>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            fontSize: 13,
                            color: theme.colors.textSecondary,
                        }}
                    >
                        <span>
                            {anchorSummary.operationsCount}{" "}
                            {anchorSummary.operationsCount === 1 ? "operation" : "operations"}
                        </span>
                        {hasDailyLimit && (
                            <>
                                <span>•</span>
                                <Amount
                                    value={limitDelta}
                                    currency={currency}
                                    fontSize={13}
                                    fontWeight={600}
                                    color={isWithinLimit ? theme.colors.success : theme.colors.danger}
                                    signed
                                />
                                <span>to daily limit</span>
                            </>
                        )}
                    </div>

                    {hasDailyLimit && (
                        <span
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 12,
                                fontWeight: 600,
                                padding: "4px 10px",
                                borderRadius: 12,
                                color: isWithinLimit ? theme.colors.success : theme.colors.danger,
                                background: isWithinLimit
                                    ? "rgba(45, 212, 191, 0.14)"
                                    : "rgba(255, 90, 82, 0.14)",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {isWithinLimit ? (
                                <>
                                    Within limit <Check size={13} />
                                </>
                            ) : (
                                "Over limit"
                            )}
                        </span>
                    )}
                </div>
            </Card>

            {/* 2. Search input */}
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 14px",
                    borderRadius: 14,
                    background: theme.colors.surface,
                    border: "1px solid rgba(255, 255, 255, 0.06)",
                }}
            >
                <Search size={18} color={theme.colors.textSecondary} style={{ flexShrink: 0 }} />
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search transactions..."
                    style={{
                        flex: 1,
                        border: "none",
                        outline: "none",
                        background: "transparent",
                        color: theme.colors.textPrimary,
                        fontSize: 15,
                        fontFamily: "inherit",
                    }}
                />
            </div>

            {/* 3. Filter chips row + Export/Options trigger */}
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <button
                        type="button"
                        onClick={() => setTypeFilter("all")}
                        style={getFilterChipStyle(typeFilter === "all")}
                    >
                        <span>All</span>
                        <ChevronDown size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => setTypeFilter("expenses")}
                        style={getFilterChipStyle(typeFilter === "expenses")}
                    >
                        <span>Expenses</span>
                        <ChevronDown size={14} />
                    </button>

                    <button
                        type="button"
                        onClick={() => setTypeFilter("income")}
                        style={getFilterChipStyle(typeFilter === "income")}
                    >
                        <span>Income</span>
                        <ChevronDown size={14} />
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setIsExportOpen(true)}
                    aria-label="Download / Export"
                    title="Export transactions"
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        border: "1px solid rgba(255, 255, 255, 0.06)",
                        background: theme.colors.surface,
                        color: theme.colors.textSecondary,
                        cursor: "pointer",
                        flexShrink: 0,
                    }}
                >
                    <SlidersHorizontal size={16} />
                </button>
            </div>

            {/* 4. Grouped day sections */}
            {isEmpty ? (
                <NoAvailableData text="No expenses in this period" />
            ) : isFilteredEmpty ? (
                <NoAvailableData text="No matching transactions" />
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    {filteredGroups.map((group) => (
                        <DaySection
                            key={group.date.getTime()}
                            date={group.date}
                            currency={currency}
                            categories={categories}
                            items={group.items}
                        />
                    ))}
                </div>
            )}

            {/* 5. Footer: View all / load more button & infinite scroll sentinel */}
            {!isEmpty && hasMore && !isLoadingMore && !error && (
                <button
                    type="button"
                    onClick={loadMore}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        width: "100%",
                        padding: "13px 16px",
                        borderRadius: 14,
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        background: theme.colors.surface,
                        color: theme.colors.textPrimary,
                        fontSize: 15,
                        fontWeight: 600,
                        cursor: "pointer",
                    }}
                >
                    <Calendar size={17} color={theme.colors.textSecondary} />
                    <span>View all transactions →</span>
                </button>
            )}

            <div
                ref={sentinelRef}
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 0 16px",
                    minHeight: 32,
                }}
            >
                {isLoadingMore && (
                    <Loader2
                        size={20}
                        color={theme.colors.primary}
                        style={{ animation: "spin 1s linear infinite" }}
                    />
                )}
                {error?.phase === "more" && <ErrorData error={error.message} onRetry={retry} />}
                {!hasMore && !isLoadingMore && !error && !isEmpty && (
                    <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                        No earlier data
                    </span>
                )}
            </div>

            {isExportOpen && (
                <ExportSheet initialDate={anchorDate} currency={currency} onClose={closeExport} />
            )}
        </div>
    );
};

const getFilterChipStyle = (isActive: boolean): CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "7px 12px",
    borderRadius: 10,
    border: isActive
        ? `1px solid ${theme.colors.primary}`
        : "1px solid rgba(255, 255, 255, 0.06)",
    background: isActive ? "rgba(45, 212, 191, 0.12)" : theme.colors.surface,
    color: isActive ? theme.colors.primary : theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: isActive ? 600 : 500,
    cursor: "pointer",
});