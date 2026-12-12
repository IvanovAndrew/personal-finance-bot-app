import { Check, Download, Loader2, Search } from "lucide-react";
import { type FC, useCallback, useMemo, useState } from "react";

import { terms } from "../../../constants/strings.ts";
import { useLoadMoreSentinel } from "./useLoadMoreSentinel.ts";
import { getCategoryMeta, getSubCategoryName } from "../../../shared/categories/categoryUtils.ts";
import { formatDayWithWeekday } from "../../../shared/lib/date/formatter.ts";
import { Card } from "../../../shared/ui/Card.tsx";
import { ErrorMessageCard as ErrorData } from "../../../shared/ui/ErrorMessage.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { DaySection } from "./DaySection.tsx";
import { filterGroups, summarizeDay } from "./dailyTimeline.ts";
import type { DailyTimeline } from "./useDailyTimeline.ts";
import { subtractMoney, type Currency, type Money } from "../../../entities/money/money.ts";
import {theme} from "../../../shared/theme/theme.ts";
import {ExportSheet} from "../../export/ExportSheet.tsx";
import {Amount} from "../../../entities/money/Amount.tsx";
import type {Category} from "../../../entities/category/category.ts";

interface TransactionsGridProps {
    timeline: DailyTimeline;
    currency: Currency;
    categories?: Category[];
    /** The day selected in the header; the summary card & export sheet start from it. */
    anchorDate: Date;
    /** Daily spending limit (from the Overview). Without it the card shows no limit status. */
    dailyLimit?: Money;
}

/** The Daily tab: selected-day card, search, and the grouped timeline. Rules live in dailyTimeline.ts. */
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
    const closeExport = useCallback(() => setIsExportOpen(false), []);

    const day = useMemo(() => summarizeDay(groups, anchorDate, currency), [groups, anchorDate, currency]);

    // Category and subcategory are stored as codes; the person searches by the names on screen
    const filteredGroups = useMemo(
        () =>
            filterGroups(groups, searchQuery, (e) => [
                getCategoryMeta(categories, e.category.code).name,
                getSubCategoryName(categories, e.category.code, e.subCategory?.code),
            ]),
        [groups, searchQuery, categories]
    );

    const isSearching = searchQuery.trim() !== "";
    const isEmpty = groups.length === 0;

    // While searching, do not walk the whole history in the background to look for matches
    const sentinelRef = useLoadMoreSentinel({
        enabled: hasMore && !isLoading && !isLoadingMore && !error && !isEmpty && !isSearching,
        onLoadMore: loadMore,
        rearmKey: groups.length,
    });

    if (isLoading && isEmpty) return <LoadingData text="Loading expenses..." />;
    if (error?.phase === "initial") return <ErrorData error={error.message} onRetry={retry} />;

    const hasLimit = !!dailyLimit && dailyLimit.amount > 0;
    const toLimit = hasLimit ? subtractMoney(dailyLimit, day.total) : { amount: 0, currency };
    const isWithinLimit = toLimit.amount >= 0;
    const limitColor = isWithinLimit ? theme.colors.success : theme.colors.danger;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* 1. Selected day */}
            <Card style={{ display: "flex", flexDirection: "column", gap: 8, padding: 16, textAlign: "left" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: 17, fontWeight: 700, color: theme.colors.textPrimary }}>
                        {formatDayWithWeekday(anchorDate)}
                    </span>
                    <Amount value={day.total} fontSize={18} fontWeight={700} />
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: theme.colors.textSecondary }}>
                        <span>
                            {day.operations} {day.operations === 1 ? "operation" : "operations"}
                        </span>
                        {hasLimit && (
                            <>
                                <span>•</span>
                                <Amount value={toLimit} fontSize={13} fontWeight={600} color={limitColor} signed />
                                <span>to daily limit</span>
                            </>
                        )}
                    </div>

                    {hasLimit && (
                        <span
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 12,
                                fontWeight: 600,
                                padding: "4px 10px",
                                borderRadius: 12,
                                color: limitColor,
                                background: isWithinLimit ? theme.colors.primaryLight : theme.colors.dangerLight,
                                whiteSpace: "nowrap",
                            }}
                        >
                            {isWithinLimit ? (
                                <>
                                    Within limit <Check size={13} />
                                </>
                            ) : (
                                terms.overLimit
                            )}
                        </span>
                    )}
                </div>
            </Card>

            {/* 2. Search + export. There is no income/expense filter: this timeline only holds expenses. */}
            <div style={{ display: "flex", gap: 10 }}>
                <label
                    style={{
                        flex: 1,
                        minWidth: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "0 14px",
                        height: 46,
                        boxSizing: "border-box",
                        borderRadius: theme.colors.radiusPill,
                        background: theme.colors.surface,
                        border: `1px solid ${theme.colors.hairline}`,
                    }}
                >
                    <Search size={18} color={theme.colors.textSecondary} style={{ flexShrink: 0 }} />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={terms.searchTransactions}
                        aria-label={terms.searchTransactions}
                        style={{
                            flex: 1,
                            minWidth: 0,
                            border: "none",
                            outline: "none",
                            background: "transparent",
                            color: theme.colors.textPrimary,
                            fontSize: 15,
                            fontFamily: "inherit",
                        }}
                    />
                </label>

                <button
                    type="button"
                    onClick={() => setIsExportOpen(true)}
                    aria-label={terms.download}
                    title={terms.download}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 46,
                        height: 46,
                        flexShrink: 0,
                        borderRadius: "50%",
                        border: `1px solid ${theme.colors.hairline}`,
                        background: theme.colors.surface,
                        cursor: "pointer",
                    }}
                >
                    <Download size={18} color={theme.colors.primary} />
                </button>
            </div>

            {/* 3. Timeline */}
            {isEmpty ? (
                <NoAvailableData text="No expenses in this period" />
            ) : filteredGroups.length === 0 ? (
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

            <div
                ref={sentinelRef}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "8px 0 16px", minHeight: 32 }}
            >
                {isLoadingMore && <Loader2 size={20} color={theme.colors.primary} style={{ animation: "spin 1s linear infinite" }} />}
                {error?.phase === "more" && <ErrorData error={error.message} onRetry={retry} />}

                {isSearching && hasMore && !isLoadingMore && !error && (
                    <>
                        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>Search covers the loaded days only</span>
                        <button
                            type="button"
                            onClick={loadMore}
                            style={{
                                padding: "10px 18px",
                                borderRadius: theme.colors.radiusPill,
                                border: `1px solid ${theme.colors.hairline}`,
                                background: theme.colors.surface,
                                color: theme.colors.textPrimary,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                        >
                            Load earlier days
                        </button>
                    </>
                )}

                {!hasMore && !isLoadingMore && !error && !isEmpty && (
                    <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>No earlier data</span>
                )}
            </div>

            {isExportOpen && <ExportSheet initialDate={anchorDate} currency={currency} onClose={closeExport} />}
        </div>
    );
};
