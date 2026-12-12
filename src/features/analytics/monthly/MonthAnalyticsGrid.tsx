import { ArrowDown, ArrowUp, Calendar, ChevronRight, PiggyBank, Star } from "lucide-react";
import { type CSSProperties, type FC, type ReactNode, useCallback, useMemo, useState } from "react";

import { terms } from "../../../constants/strings.ts";
import { formatDateMMMMYYYY, formatMonth } from "../../../shared/lib/date/formatter.ts";
import { formatCompact, formatCurrencyValue } from "../../../shared/lib/numberFormatter.ts";
import { parseMonthString } from "../../../shared/lib/date/parser.ts";
import { type MonthMode } from "../../../domain/analyticUtils.ts";
import { BottomSheet } from "../../../shared/ui/BottomSheet.tsx";
import { Card, Divider } from "../../../shared/ui/Card.tsx";
import { ChartComponent, type ChartDataItem } from "../components/ChartComponent.tsx";
import { ExpensesBreakdownGrid } from "../components/ExpensesBreakdownGrid.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { SegmentedControl } from "../../../shared/ui/SegmentedControl.tsx";
import {
    averagePerDay,
    buildBreakdown,
    buildMonthView,
    compareWithPreviousMonth,
    savingsRate,
} from "./monthAnalytics.ts";
import type {Currency, Money} from "../../../entities/money/money.ts";
import type {MonthlyAnalytics} from "../../../domain/analytics.ts";
import {theme} from "../../../shared/theme/theme.ts";
import {Amount} from "../../../entities/money/Amount.tsx";
import type {Category} from "../../../entities/category/category.ts";

interface MonthAnalyticsGridProps {
    outcomeCategories?: Category[];
    incomeCategories?: Category[];
    currency: Currency;
    monthlyData: MonthlyAnalytics | null;
    isLoading?: boolean;
}

interface Slice {
    key: string;
    label: string;
    percent: number;
    color: string;
}

const MODE_OPTIONS: { value: MonthMode; label: string }[] = [
    { value: "total", label: "Total" },
    { value: "real", label: "Real" },
    { value: "everyday", label: "Everyday" },
];

const OTHER_COLOR = "#7C8CA5";

const cardBase: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    textAlign: "left",
    alignItems: "stretch",
};

/* ---------- Small pieces ---------- */

/** "↑ +15%" / "↓ -8%". `goodWhenDown`: for expenses a drop is the good direction. */
const Delta: FC<{ value: number; goodWhenDown?: boolean }> = ({ value, goodWhenDown = false }) => {
    const isGood = goodWhenDown ? value <= 0 : value >= 0;
    const Icon = value >= 0 ? ArrowUp : ArrowDown;
    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                fontSize: 13,
                fontWeight: 600,
                color: isGood ? theme.colors.success : theme.colors.danger,
            }}
        >
            <Icon size={13} />
            {value > 0 ? `+${value}%` : `${value}%`}
        </span>
    );
};

const LegendDot: FC<{ color: string; size?: number }> = ({ color, size = 8 }) => (
    <span style={{ width: size, height: size, borderRadius: "50%", background: color, flexShrink: 0 }} />
);

const MiniStat: FC<{ icon: ReactNode; value: ReactNode; label: string }> = ({ icon, value, label }) => (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "12px 4px" }}>
        {icon}
        <span style={{ fontSize: 14, fontWeight: 700, color: theme.colors.textPrimary, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {value}
        </span>
        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>{label}</span>
    </div>
);

const CompactDonut: FC<{ slices: Slice[]; total: number; symbol: string }> = ({ slices, total, symbol }) => {
    const size = 114;
    const strokeWidth = 16;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    let accumulated = 0;

    return (
        <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }} aria-hidden>
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255, 255, 255, 0.08)" strokeWidth={strokeWidth} />
                {slices.map((slice) => {
                    const dash = (slice.percent / 100) * circumference;
                    const offset = -(accumulated / 100) * circumference;
                    accumulated += slice.percent;
                    return (
                        <circle
                            key={slice.key}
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
                })}
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.15 }}>
                <span style={{ fontSize: 17, fontWeight: 700, color: theme.colors.textPrimary }}>{formatCompact(total)}</span>
                <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>{symbol}</span>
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
    const asMoney = (amount: number): Money => ({ amount, currency });
    // null = the latest month
    const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [viewMode, setViewMode] = useState<MonthMode>("real");

    const view = useMemo(
        () => buildMonthView(monthlyData?.months ?? [], viewMode, selectedMonth),
        [monthlyData, viewMode, selectedMonth]
    );
    const { sortedMonths, points, activeIndex, activeMonth, activeValues } = view;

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

    const comparison = useMemo(() => compareWithPreviousMonth(points, activeIndex), [points, activeIndex]);

    // The same categories and the same mode as the full breakdown sheet: top 4 + "Other"
    const slices = useMemo<Slice[]>(() => {
        if (!activeMonth) return [];
        const { top, other } = buildBreakdown(activeMonth, viewMode);
        const result: Slice[] = top.map((item) => {
            return { key: item.category.code, label: item.category.name, percent: item.share * 100, color: item.category.color || OTHER_COLOR };
        });
        if (other) result.push({ key: "__other__", label: terms.other, percent: other.share * 100, color: OTHER_COLOR });
        return result;
    }, [activeMonth, viewMode, outcomeCategories]);

    const topCategoryName = slices.length > 0 && slices[0].key !== "__other__" ? slices[0].label : null;

    const closeModal = useCallback(() => setIsModalOpen(false), []);

    if (isLoading) {
        return <LoadingData text="Loading monthly data..." />;
    }

    if (!monthlyData || !monthlyData.months || monthlyData.months.length === 0 || !activeMonth) {
        return <NoAvailableData />;
    }

    const activeDate = parseMonthString(activeMonth.month);
    const activeMonthShort = formatMonth(activeDate);
    const activeMonthTitle = formatDateMMMMYYYY(activeDate);

    const { income, outcome } = activeValues;
    const net = income - outcome;
    const rate = savingsRate(income, outcome);
    const avgPerDay = averagePerDay(outcome, activeMonth.month);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <SegmentedControl options={MODE_OPTIONS} selectedValue={viewMode} onChange={setViewMode} variant="soft" />

            {/* 1. Net cash flow of the selected month */}
            <Card style={{ ...cardBase, padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                        <span style={{ fontSize: 15, color: theme.colors.textSecondary }}>
                            {terms.netCashFlow} · {activeMonthShort}
                        </span>
                        <Amount
                            value={asMoney(net)}
                            fontSize={34}
                            fontWeight={700}
                            color={net >= 0 ? theme.colors.success : theme.colors.danger}
                            symbolColor={net >= 0 ? theme.colors.success : theme.colors.danger}
                            symbolScale={0.75}
                            signed
                        />
                    </div>

                    {comparison.net !== null && comparison.previousMonth && (
                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                padding: "6px 12px",
                                borderRadius: 12,
                                lineHeight: 1.25,
                                background: comparison.net >= 0 ? theme.colors.primaryLight : theme.colors.dangerLight,
                                flexShrink: 0,
                            }}
                        >
                            <Delta value={comparison.net} />
                            <span style={{ fontSize: 11, color: theme.colors.textSecondary }}>
                                vs {formatMonth(parseMonthString(comparison.previousMonth))}
                            </span>
                        </div>
                    )}
                </div>
            </Card>

            {/* 2. Income / Expenses of the selected month */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Card style={{ ...cardBase, padding: 16, gap: 6 }}>
                    <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>{terms.income}</span>
                    <Amount value={asMoney(income)} fontSize={19} color={theme.colors.success} signed />
                    {comparison.income !== null && <Delta value={comparison.income} />}
                </Card>

                <Card style={{ ...cardBase, padding: 16, gap: 6 }}>
                    <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>{terms.expenses}</span>
                    <Amount value={asMoney(-outcome)} fontSize={19} color={theme.colors.danger} signed />
                    {comparison.outcome !== null && <Delta value={comparison.outcome} goodWhenDown />}
                </Card>
            </div>

            {/* 3. Chart: tap a month to select it */}
            <Card style={{ ...cardBase, padding: 14, gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20, fontSize: 13, color: theme.colors.textSecondary }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <LegendDot color={theme.colors.success} />
                        {terms.income}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <LegendDot color={theme.colors.danger} />
                        {terms.expenses}
                    </span>
                </div>

                <ChartComponent
                    data={chartData}
                    selectedIndex={activeIndex}
                    onSelect={(index) => setSelectedMonth(sortedMonths[index]?.month ?? null)}
                    showDualBar
                    formatAmount={(val) => `${formatCurrencyValue(val, "round")} ${currency.symbol}`}
                />
            </Card>

            {/* 4. Expense breakdown + quick stats of the selected month */}
            <Card padding={0} style={{ ...cardBase, overflow: "hidden" }}>
                <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "16px 16px 0",
                        border: "none",
                        background: "transparent",
                        font: "inherit",
                        cursor: "pointer",
                    }}
                >
                    <span style={{ fontSize: 16, fontWeight: 600, color: theme.colors.textPrimary }}>
                        {terms.expenseBreakdown}{" "}
                        <span style={{ fontWeight: 400, color: theme.colors.textSecondary }}>({activeMonthShort})</span>
                    </span>
                    <ChevronRight size={18} color={theme.colors.textSecondary} />
                </button>

                <div style={{ display: "flex", alignItems: "center", gap: 18, padding: 16 }}>
                    <CompactDonut slices={slices} total={outcome} symbol={currency.symbol} />

                    {slices.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 0 }}>
                            {slices.map((slice) => (
                                <div key={slice.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                                    <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                                        <LegendDot color={slice.color} size={9} />
                                        <span style={{ color: theme.colors.textPrimary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                            {slice.label}
                                        </span>
                                    </span>
                                    <span style={{ fontWeight: 600, color: theme.colors.textPrimary, flexShrink: 0 }}>
                                        {Math.round(slice.percent)}%
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <span style={{ fontSize: 13, color: theme.colors.textSecondary }}>No expenses in this mode</span>
                    )}
                </div>

                <Divider />

                <div style={{ display: "flex" }}>
                    <MiniStat
                        icon={<Calendar size={18} color={theme.colors.primary} />}
                        value={<Amount value={asMoney(Math.round(avgPerDay))} fontSize={14} symbolScale={0.85} />}
                        label={terms.avgPerDay}
                    />
                    <div style={{ width: 1, background: theme.colors.hairline }} />
                    <MiniStat
                        icon={<Star size={18} color={theme.colors.warning} />}
                        value={topCategoryName ?? "—"}
                        label={terms.topCategory}
                    />
                    <div style={{ width: 1, background: theme.colors.hairline }} />
                    <MiniStat
                        icon={<PiggyBank size={18} color={theme.colors.primary} />}
                        value={rate === null ? "—" : `${rate}%`}
                        label={terms.saved}
                    />
                </div>
            </Card>

            {isModalOpen && (
                <BottomSheet title={`${terms.breakdownFor} · ${activeMonthTitle}`} onClose={closeModal}>
                    <ExpensesBreakdownGrid
                        activeMonth={activeMonth}
                        viewMode={viewMode}
                        outcomeCategories={outcomeCategories}
                        incomeCategories={incomeCategories}
                        activeMonthValues={{
                            income: asMoney(activeValues.income),
                            outcome: asMoney(activeValues.outcome),
                        }}
                        currency={currency}
                    />
                </BottomSheet>
            )}
        </div>
    );
};
