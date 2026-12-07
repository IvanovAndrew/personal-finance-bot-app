import {
    ArrowDown,
    ArrowUp,
    Calendar,
    ChevronRight,
    Receipt,
    Star,
} from "lucide-react";
import { type CSSProperties, type FC, useCallback, useMemo, useState } from "react";

import { theme } from "../../../App.styles.ts";
import { terms } from "../../../constants/strings.ts";
import type { MonthlyAnalyticsResponse } from "../../../services/api.ts";
import type { Category, Currency } from "../../../types/finance.ts";
import { formatDateMMMMYYYY, formatMonth } from "../../../utils/dateformatter.ts";
import { formatCurrencyValue } from "../../../utils/numberformatter.ts";
import { parseMonthString } from "../../../utils/dateparser.ts";
import { type MonthMode } from "../../../utils/analyticUtils.ts";
import { Amount } from "../../Amount.tsx";
import { BottomSheet } from "../../../shared/ui/BottomSheet.tsx";
import { Card } from "../../../shared/ui/Card.tsx";
import { ChartComponent, type ChartDataItem } from "../../ChartComponent.tsx";
import { ExpensesBreakdownGrid } from "../../ExpensesBreakdownGrid.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { SegmentedControl } from "../../SegmentedControl.tsx";
import { buildMonthView } from "./monthAnalytics.ts";

interface MonthAnalyticsGridProps {
    outcomeCategories?: Category[];
    incomeCategories?: Category[];
    currency: Currency;
    monthlyData: MonthlyAnalyticsResponse | null;
    isLoading?: boolean;
}

interface BreakdownSlice {
    code: string;
    label: string;
    amount: number;
    percent: number;
    color: string;
}

const MODE_OPTIONS: { value: MonthMode; label: string }[] = [
    { value: "total", label: "Total" },
    { value: "real", label: "Real" },
    { value: "everyday", label: "Everyday" },
];

const FALLBACK_COLORS = [
    "#2DD4BF",
    "#38BDF8",
    "#FB923C",
    "#A78BFA",
    "#94A3B8",
];

const cardBase: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    textAlign: "left",
    alignItems: "stretch",
};

/** Computes percentage delta between current and previous values. */
const calcPercentDelta = (current: number, previous: number | undefined): number | null => {
    if (previous === undefined || previous === 0) return null;
    return Math.round(((current - previous) / Math.abs(previous)) * 100);
};

/** Formats large numbers compactly (e.g. 12 515 755 -> "12.5M"). */
const formatCompactValue = (value: number): string => {
    const abs = Math.abs(value);
    if (abs >= 1_000_000) {
        return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
    }
    if (abs >= 1_000) {
        return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
    }
    return formatCurrencyValue(value, "round");
};

/* ---------- Compact Donut Ring for Expense Breakdown card ---------- */

const CompactDonut: FC<{
    slices: BreakdownSlice[];
    totalAmount: number;
    currencySymbol: string;
}> = ({ slices, totalAmount, currencySymbol }) => {
    const size = 114;
    const strokeWidth = 16;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    let accumulated = 0;

    return (
        <div
            style={{
                position: "relative",
                width: size,
                height: size,
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
            }}
        >
            <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
                {slices.length === 0 ? (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.08)"
                        strokeWidth={strokeWidth}
                    />
                ) : (
                    slices.map((slice) => {
                        const dash = (slice.percent / 100) * circumference;
                        const offset = -(accumulated / 100) * circumference;
                        accumulated += slice.percent;

                        return (
                            <circle
                                key={slice.code}
                                cx={size / 2}
                                cy={size / 2}
                                r={radius}
                                fill="none"
                                stroke={slice.color}
                                strokeWidth={strokeWidth}
                                strokeDasharray={`${dash} ${circumference}`}
                                strokeDashoffset={offset}
                            />
                        );
                    })
                )}
            </svg>

            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1.15,
                    pointerEvents: "none",
                }}
            >
                <span style={{ fontSize: 15, fontWeight: 700, color: theme.colors.textPrimary }}>
                    {formatCompactValue(totalAmount)}
                </span>
                <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                    {currencySymbol}
                </span>
            </div>
        </div>
    );
};

/* ---------- Main component ---------- */

export const MonthAnalyticsGrid: FC<MonthAnalyticsGridProps> = ({
                                                                    outcomeCategories = [],
                                                                    incomeCategories = [],
                                                                    currency,
                                                                    monthlyData,
                                                                    isLoading,
                                                                }) => {
    // null = latest month
    const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [viewMode, setViewMode] = useState<MonthMode>("real");

    const view = useMemo(
        () => buildMonthView(monthlyData?.months ?? [], viewMode, selectedMonth),
        [monthlyData, viewMode, selectedMonth]
    );
    const {
        sortedMonths,
        totals,
        points,
        activeIndex,
        activeMonth,
        activeValues: activeMonthValues,
    } = view;

    const chartData = useMemo<ChartDataItem[]>(
        () =>
            points.map((p) => {
                const date = parseMonthString(p.monthStr);
                return {
                    id: p.monthStr,
                    label: formatMonth(date),
                    subLabel: date.getFullYear().toString(),
                    fullName: formatDateMMMMYYYY(date),
                    value1: p.income,
                    value2: p.outcome,
                };
            }),
        [points]
    );

    // Month-over-month deltas relative to the month right before activeIndex
    const momComparison = useMemo(() => {
        const currentPoint = points[activeIndex];
        const prevPoint = activeIndex > 0 ? points[activeIndex - 1] : undefined;

        if (!currentPoint || !prevPoint) {
            return {
                prevLabel: null,
                netDelta: null,
                incomeDelta: null,
                outcomeDelta: null,
            };
        }

        const currentNet = currentPoint.income - currentPoint.outcome;
        const prevNet = prevPoint.income - prevPoint.outcome;
        const prevDate = parseMonthString(prevPoint.monthStr);

        return {
            prevLabel: formatMonth(prevDate),
            netDelta: calcPercentDelta(currentNet, prevNet),
            incomeDelta: calcPercentDelta(currentPoint.income, prevPoint.income),
            outcomeDelta: calcPercentDelta(currentPoint.outcome, prevPoint.outcome),
        };
    }, [points, activeIndex]);

    // Extract top 4 outcome categories + "Other" for the compact donut & legend
    const breakdownSlices = useMemo<BreakdownSlice[]>(() => {
        if (!activeMonth) return [];

        const rawMap =
            (activeMonth as unknown as Record<string, unknown>).outcomeByCategory ??
            (activeMonth as unknown as Record<string, unknown>).categories ??
            (activeMonth as unknown as Record<string, unknown>).outcomes;

        if (!rawMap || typeof rawMap !== "object") return [];

        const entries: { code: string; amount: number }[] = Array.isArray(rawMap)
            ? rawMap.map((item: { category?: string; code?: string; amount?: number; total?: number }) => ({
                code: item.category ?? item.code ?? "Other",
                amount: Math.abs(item.amount ?? item.total ?? 0),
            }))
            : Object.entries(rawMap as Record<string, number>).map(([code, amount]) => ({
                code,
                amount: Math.abs(Number(amount) || 0),
            }));

        const positive = entries.filter((e) => e.amount > 0).sort((a, b) => b.amount - a.amount);
        const total = positive.reduce((sum, e) => sum + e.amount, 0);
        if (total === 0) return [];

        const top = positive.slice(0, 4);
        const restAmount = positive.slice(4).reduce((sum, e) => sum + e.amount, 0);

        const mapped: BreakdownSlice[] = top.map((item, idx) => {
            const cat = outcomeCategories.find(
                (c) => c.name === item.code || (c as Category & { code?: string }).code === item.code
            );
            return {
                code: item.code,
                label: cat?.name ?? item.code,
                amount: item.amount,
                percent: Math.round((item.amount / total) * 100),
                color: cat?.color ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
            };
        });

        if (restAmount > 0) {
            const usedPct = mapped.reduce((s, m) => s + m.percent, 0);
            mapped.push({
                code: "__other__",
                label: "Other",
                amount: restAmount,
                percent: Math.max(100 - usedPct, 1),
                color: FALLBACK_COLORS[4],
            });
        }

        return mapped;
    }, [activeMonth, outcomeCategories]);

    // Bottom 3 summary metrics for the active month
    const monthStats = useMemo(() => {
        if (!activeMonth) {
            return { avgPerDay: 0, avgCheck: null as number | null, maxDay: null as number | null };
        }

        const parsedDate = parseMonthString(activeMonth.month);
        const now = new Date();
        const isCurrentMonth =
            parsedDate.getFullYear() === now.getFullYear() &&
            parsedDate.getMonth() === now.getMonth();
        const daysInMonth = isCurrentMonth
            ? Math.max(now.getDate(), 1)
            : new Date(parsedDate.getFullYear(), parsedDate.getMonth() + 1, 0).getDate();

        const avgPerDay = activeMonthValues.outcome / Math.max(daysInMonth, 1);

        const extended = activeMonth as unknown as {
            operationsCount?: number;
            transactionsCount?: number;
            maxDayOutcome?: number;
            maxDailyOutcome?: number;
        };

        const opsCount = extended.operationsCount ?? extended.transactionsCount;
        const avgCheck =
            typeof opsCount === "number" && opsCount > 0
                ? activeMonthValues.outcome / opsCount
                : null;

        const maxDay =
            typeof extended.maxDayOutcome === "number"
                ? extended.maxDayOutcome
                : typeof extended.maxDailyOutcome === "number"
                    ? extended.maxDailyOutcome
                    : null;

        return { avgPerDay, avgCheck, maxDay };
    }, [activeMonth, activeMonthValues.outcome]);

    const closeModal = useCallback(() => setIsModalOpen(false), []);

    if (isLoading) {
        return <LoadingData text="Loading monthly data..." />;
    }

    if (!monthlyData || !monthlyData.months || monthlyData.months.length === 0) {
        return <NoAvailableData />;
    }

    const activeDate = activeMonth ? parseMonthString(activeMonth.month) : new Date();
    const activeMonthShort = formatMonth(activeDate);
    const activeMonthTitle = formatDateMMMMYYYY(activeDate);
    const netCashFlow = totals.net;
    const isNetPositive = netCashFlow >= 0;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Mode switcher (Total / Real / Everyday) */}
            <SegmentedControl options={MODE_OPTIONS} selectedValue={viewMode} onChange={setViewMode} />

            {/* 1. Net cash flow hero card */}
            <Card style={{ ...cardBase, padding: 18, gap: 8 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 12,
                    }}
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <span style={{ fontSize: 15, color: theme.colors.textSecondary }}>
                            Net cash flow
                        </span>
                        <Amount
                            value={netCashFlow}
                            currency={currency}
                            fontSize={30}
                            fontWeight={700}
                            color={isNetPositive ? theme.colors.success : theme.colors.danger}
                            signed
                        />
                    </div>

                    {momComparison.netDelta !== null && momComparison.prevLabel && (
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                padding: "6px 12px",
                                borderRadius: 12,
                                background:
                                    momComparison.netDelta >= 0
                                        ? "rgba(45, 212, 191, 0.14)"
                                        : "rgba(255, 90, 82, 0.14)",
                                color:
                                    momComparison.netDelta >= 0
                                        ? theme.colors.success
                                        : theme.colors.danger,
                                lineHeight: 1.2,
                            }}
                        >
                            <span
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 2,
                                    fontSize: 13,
                                    fontWeight: 700,
                                }}
                            >
                                {momComparison.netDelta >= 0 ? (
                                    <ArrowUp size={13} />
                                ) : (
                                    <ArrowDown size={13} />
                                )}
                                {momComparison.netDelta >= 0
                                    ? `+${momComparison.netDelta}%`
                                    : `${momComparison.netDelta}%`}
                            </span>
                            <span style={{ fontSize: 11, opacity: 0.85 }}>
                                vs {momComparison.prevLabel}
                            </span>
                        </div>
                    )}
                </div>
            </Card>

            {/* 2. Income & Expenses 2-column row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {/* Income */}
                <Card style={{ ...cardBase, padding: 16, gap: 6 }}>
                    <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>
                        {terms.income}
                    </span>
                    <Amount
                        value={totals.income}
                        currency={currency}
                        fontSize={19}
                        fontWeight={700}
                        color={theme.colors.success}
                        signed
                    />
                    {momComparison.incomeDelta !== null && (
                        <span
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                                fontSize: 13,
                                fontWeight: 600,
                                color:
                                    momComparison.incomeDelta >= 0
                                        ? theme.colors.success
                                        : theme.colors.danger,
                            }}
                        >
                            {momComparison.incomeDelta >= 0 ? (
                                <ArrowUp size={13} />
                            ) : (
                                <ArrowDown size={13} />
                            )}
                            {momComparison.incomeDelta >= 0
                                ? `+${momComparison.incomeDelta}%`
                                : `${momComparison.incomeDelta}%`}
                        </span>
                    )}
                </Card>

                {/* Expenses */}
                <Card style={{ ...cardBase, padding: 16, gap: 6 }}>
                    <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>
                        {terms.expenses}
                    </span>
                    <Amount
                        value={-totals.outcome}
                        currency={currency}
                        fontSize={19}
                        fontWeight={700}
                        color={theme.colors.danger}
                        signed
                    />
                    {momComparison.outcomeDelta !== null && (
                        <span
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                                fontSize: 13,
                                fontWeight: 600,
                                color:
                                    momComparison.outcomeDelta <= 0
                                        ? theme.colors.success
                                        : theme.colors.danger,
                            }}
                        >
                            {momComparison.outcomeDelta >= 0 ? (
                                <ArrowUp size={13} />
                            ) : (
                                <ArrowDown size={13} />
                            )}
                            {momComparison.outcomeDelta >= 0
                                ? `+${momComparison.outcomeDelta}%`
                                : `${momComparison.outcomeDelta}%`}
                        </span>
                    )}
                </Card>
            </div>

            {/* 3. Dual bar chart card with Income / Expenses legend */}
            <Card style={{ ...cardBase, padding: 14, gap: 10 }}>
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 20,
                        fontSize: 13,
                        color: theme.colors.textSecondary,
                    }}
                >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <span
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: theme.colors.success,
                            }}
                        />
                        {terms.income}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <span
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: theme.colors.danger,
                            }}
                        />
                        {terms.expenses}
                    </span>
                </div>

                <ChartComponent
                    data={chartData}
                    selectedIndex={activeIndex}
                    onSelect={(index) => setSelectedMonth(sortedMonths[index]?.month ?? null)}
                    showDualBar={true}
                    formatAmount={(val) => `${formatCurrencyValue(val, "round")} ${currency.symbol}`}
                />
            </Card>

            {/* 4. Expense breakdown card (opens full breakdown sheet on click) */}
            {activeMonth && (
                <Card
                    onClick={() => setIsModalOpen(true)}
                    style={{
                        ...cardBase,
                        padding: 16,
                        gap: 14,
                        cursor: "pointer",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <span style={{ fontSize: 16, fontWeight: 600, color: theme.colors.textPrimary }}>
                            Expense breakdown ({activeMonthShort})
                        </span>
                        <ChevronRight size={18} color={theme.colors.textSecondary} />
                    </div>

                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 18,
                        }}
                    >
                        <CompactDonut
                            slices={breakdownSlices}
                            totalAmount={activeMonthValues.outcome}
                            currencySymbol={currency.symbol}
                        />

                        {breakdownSlices.length > 0 ? (
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 8,
                                    flex: 1,
                                    minWidth: 0,
                                }}
                            >
                                {breakdownSlices.map((slice) => (
                                    <div
                                        key={slice.code}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 8,
                                            fontSize: 14,
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 8,
                                                minWidth: 0,
                                            }}
                                        >
                                            <span
                                                style={{
                                                    width: 9,
                                                    height: 9,
                                                    borderRadius: "50%",
                                                    background: slice.color,
                                                    flexShrink: 0,
                                                }}
                                            />
                                            <span
                                                style={{
                                                    color: theme.colors.textPrimary,
                                                    whiteSpace: "nowrap",
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis",
                                                }}
                                            >
                                                {slice.label}
                                            </span>
                                        </div>

                                        <span
                                            style={{
                                                fontWeight: 600,
                                                color: theme.colors.textPrimary,
                                                flexShrink: 0,
                                            }}
                                        >
                                            {slice.percent}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <span style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                                Tap to view detailed category breakdown
                            </span>
                        )}
                    </div>
                </Card>
            )}

            {/* 5. Bottom 3-column mini stats: Avg. per day / Avg. check / Max day */}
            {activeMonth && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    <Card style={{ ...cardBase, alignItems: "center", padding: "12px 8px", gap: 4 }}>
                        <Calendar size={18} color={theme.colors.primary} />
                        <Amount
                            value={Math.round(monthStats.avgPerDay)}
                            currency={currency}
                            fontSize={14}
                            fontWeight={700}
                            color={theme.colors.textPrimary}
                        />
                        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                            Avg. per day
                        </span>
                    </Card>

                    <Card style={{ ...cardBase, alignItems: "center", padding: "12px 8px", gap: 4 }}>
                        <Receipt size={18} color={theme.colors.success} />
                        {monthStats.avgCheck !== null ? (
                            <Amount
                                value={Math.round(monthStats.avgCheck)}
                                currency={currency}
                                fontSize={14}
                                fontWeight={700}
                                color={theme.colors.textPrimary}
                            />
                        ) : (
                            <span style={{ fontSize: 14, fontWeight: 700, color: theme.colors.textPrimary }}>
                                —
                            </span>
                        )}
                        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                            Avg. check
                        </span>
                    </Card>

                    <Card style={{ ...cardBase, alignItems: "center", padding: "12px 8px", gap: 4 }}>
                        <Star size={18} color="#FACC15" />
                        {monthStats.maxDay !== null ? (
                            <Amount
                                value={Math.round(monthStats.maxDay)}
                                currency={currency}
                                fontSize={14}
                                fontWeight={700}
                                color={theme.colors.textPrimary}
                            />
                        ) : (
                            <span style={{ fontSize: 14, fontWeight: 700, color: theme.colors.textPrimary }}>
                                —
                            </span>
                        )}
                        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                            Max day
                        </span>
                    </Card>
                </div>
            )}

            {/* Full category breakdown bottom sheet */}
            {isModalOpen && activeMonth && (
                <BottomSheet title={`${terms.breakdownFor} · ${activeMonthTitle}`} onClose={closeModal}>
                    <ExpensesBreakdownGrid
                        activeMonth={activeMonth}
                        viewMode={viewMode}
                        outcomeCategories={outcomeCategories}
                        incomeCategories={incomeCategories}
                        activeMonthValues={activeMonthValues}
                        currency={currency}
                    />
                </BottomSheet>
            )}
        </div>
    );
};