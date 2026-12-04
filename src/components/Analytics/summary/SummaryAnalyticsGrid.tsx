import { type CSSProperties, type FC, useMemo, useState } from "react";

import { theme } from "../../../App.styles.ts";
import { terms } from "../../../constants/strings.ts";
import type { SummaryResponse } from "../../../services/api.ts";
import type { Category, Currency } from "../../../types/finance.ts";
import { parseDateKey } from "../../../utils/dates.ts";
import { formatDateDMMMMYYYY } from "../../../utils/dateformatter.ts";
import { Amount } from "../../Amount.tsx";
import { Avatar } from "../../Avatar.tsx";
import { BottomSheet } from "../../../shared/ui/BottomSheet.tsx";
import { Card, Divider } from "../../../shared/ui/Card.tsx";
import { ListRow } from "../../ListRow.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { ShopAvatar } from "../../ShopAvatar.tsx";
import { StatTile } from "../../StatTile.tsx";
import { buildFutureExpenseRows } from "./summaryAnalytics.ts";

export interface DailySpend {
    /** Any unique key for React, e.g. a YYYY-MM-DD date string */
    key: string;
    amount: number;
}

interface SummaryAnalyticsGridProps {
    currency: Currency;
    summary: SummaryResponse | null;
    categories: Category[];
    isLoading: boolean;
    /** Spending per day for the last ~14 days, oldest first. The last item is today. */
    dailySpending?: DailySpend[];
}

type ActiveSheet = "upcoming" | "balance" | null;

const TRACK_COLOR = "rgba(255, 255, 255, 0.08)";
const CHART_HEIGHT = 110;

// Single place to tune typography
const FONT = {
    hero: 36,
    big: 28,
    body: 16,
    caption: 14,
};

// Card may inherit text-align: center from its parent, so we force left alignment explicitly
const cardBase: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    textAlign: "left",
    alignItems: "stretch",
};

const secondaryText: CSSProperties = {
    color: theme.colors.textSecondary,
};

/* ---------- Progress bar: spent vs. daily limit ---------- */

const BudgetProgress: FC<{ spent: number; limit: number }> = ({ spent, limit }) => {
    const safeSpent = Math.max(spent, 0);
    const safeLimit = Math.max(limit, 0);
    const overflow = safeSpent > safeLimit;

    // On overflow the scale equals the spent amount; the limit boundary is marked with a white tick
    const scale = Math.max(safeSpent, safeLimit) || 1;
    const withinPct = (Math.min(safeSpent, safeLimit) / scale) * 100;
    const overflowPct = overflow ? ((safeSpent - safeLimit) / scale) * 100 : 0;
    const limitPct = (safeLimit / scale) * 100;

    return (
        <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={safeLimit}
            aria-valuenow={safeSpent}
            style={{ position: "relative", height: 8, borderRadius: 4, background: TRACK_COLOR }}
        >
            <div
                style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    height: "100%",
                    width: `${withinPct}%`,
                    background: theme.colors.success,
                    borderRadius: overflow ? "4px 0 0 4px" : 4,
                }}
            />
            {overflow && (
                <>
                    <div
                        style={{
                            position: "absolute",
                            left: `${limitPct}%`,
                            top: 0,
                            height: "100%",
                            width: `${overflowPct}%`,
                            background: theme.colors.danger,
                            borderRadius: "0 4px 4px 0",
                        }}
                    />
                    <div
                        style={{
                            position: "absolute",
                            left: `${limitPct}%`,
                            top: -4,
                            width: 2,
                            height: 16,
                            background: "#fff",
                        }}
                    />
                </>
            )}
        </div>
    );
};

/* ---------- Mini chart: spending per day with the limit line ---------- */

const DailySpendChart: FC<{ data: DailySpend[]; limit: number }> = ({ data, limit }) => {
    const max = Math.max(limit, ...data.map((d) => d.amount), 1);
    const px = (value: number) => Math.max((value / max) * CHART_HEIGHT, 2);

    return (
        <div style={{ position: "relative", height: CHART_HEIGHT, display: "flex", alignItems: "flex-end", gap: 5 }}>
            {data.map((d, idx) => {
                const isToday = idx === data.length - 1;
                const overLimit = d.amount > limit;
                return (
                    <div
                        key={d.key}
                        style={{
                            flex: 1,
                            height: px(d.amount),
                            borderRadius: "3px 3px 0 0",
                            background: overLimit && isToday ? theme.colors.danger : theme.colors.success,
                            opacity: isToday ? 1 : 0.45,
                        }}
                    />
                );
            })}
            {/* Daily limit line */}
            <div
                style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: px(limit),
                    borderTop: `1px dashed ${theme.colors.textSecondary}`,
                    pointerEvents: "none",
                }}
            />
        </div>
    );
};

/* ---------- Helpers ---------- */

// Label on the left, amount on the right. Stays on one line regardless of font size.
const BreakdownRow: FC<{ label: string; onClick?: () => void; children: React.ReactNode }> = ({
                                                                                                  label,
                                                                                                  onClick,
                                                                                                  children,
                                                                                              }) => (
    <button type="button" onClick={onClick} disabled={!onClick} style={{ ...rowButtonStyle, cursor: onClick ? "pointer" : "default" }}>
        <span style={{ ...secondaryText, fontSize: FONT.body }}>{label}</span>
        {children}
    </button>
);

// Caption above a value, used for the Spent / Limit pair
const StackedStat: FC<{ label: string; align: "left" | "right"; children: React.ReactNode }> = ({
                                                                                                    label,
                                                                                                    align,
                                                                                                    children,
                                                                                                }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, alignItems: align === "left" ? "flex-start" : "flex-end" }}>
        <span style={{ ...secondaryText, fontSize: FONT.caption }}>{label}</span>
        {children}
    </div>
);

/* ---------- Main component ---------- */

export const SummaryAnalyticsGrid: FC<SummaryAnalyticsGridProps> = ({
                                                                        currency,
                                                                        summary,
                                                                        categories,
                                                                        isLoading,
                                                                        dailySpending,
                                                                    }) => {
    const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

    const rows = useMemo(
        () => buildFutureExpenseRows(categories, summary?.futureExpenses ?? [], currency),
        [categories, summary?.futureExpenses, currency]
    );

    if (isLoading) {
        return <LoadingData text={"Loading data..."} />;
    }

    if (!summary) {
        return <NoAvailableData />;
    }

    const {
        totalIncome,
        totalOutcome,
        totalBalance,
        futureExpensesTotal,
        realFreeMoney,
        dailyBudgetLimit,
        todayOutcome,
        payday,
        daysUntilPayday,
    } = summary;

    const remainingToday = dailyBudgetLimit - todayOutcome;
    const isOverLimit = remainingToday < 0;
    const hasFutureExpenses = rows.length > 0;
    const hasChart = !!dailySpending && dailySpending.length > 0;

    const statusColor = isOverLimit ? theme.colors.danger : theme.colors.success;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* 1. Remaining today + progress bar */}
            <Card style={{ ...cardBase, gap: 14, padding: 20 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                        gap: 8,
                    }}
                >
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, minWidth: 0 }}>
                        <span style={{ ...secondaryText, fontSize: FONT.body }}>{terms.remainingToday}</span>
                        <Amount
                            value={remainingToday}
                            currency={currency}
                            fontSize={FONT.hero}
                            fontWeight={700}
                            color={statusColor}
                        />
                    </div>
                    {isOverLimit && (
                        <span
                            style={{
                                fontSize: FONT.caption,
                                //fontWeight: 600,
                                padding: "5px 10px",
                                borderRadius: 12,
                                color: theme.colors.danger,
                                background: "rgba(255, 90, 82, 0.15)",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {terms.overLimit}
                        </span>
                    )}
                </div>

                <BudgetProgress spent={todayOutcome} limit={dailyBudgetLimit} />

                <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <StackedStat label={terms.spentToday} align="left">
                        <Amount value={todayOutcome} currency={currency} fontSize={FONT.body} fontWeight={700} hideSymbol />
                    </StackedStat>
                    <StackedStat label={terms.dailyBudgetLimit} align="right">
                        <Amount value={dailyBudgetLimit} currency={currency} fontSize={FONT.body} fontWeight={700} hideSymbol />
                    </StackedStat>
                </div>

                <Divider />

                <span style={{ ...secondaryText, fontSize: FONT.caption }}>
                    {`${daysUntilPayday} budget days · till ${formatDateDMMMMYYYY(parseDateKey(payday))}`}
                </span>
            </Card>

            {/* 2. Safe to spend = net balance - upcoming payments */}
            <Card style={{ ...cardBase, gap: 10, padding: "16px 20px" }}>
                <span style={{ ...secondaryText, fontSize: FONT.body }}>{terms.safeToSpend}</span>
                <Amount
                    value={realFreeMoney}
                    currency={currency}
                    fontSize={FONT.big}
                    fontWeight={700}
                    color={realFreeMoney >= 0 ? theme.colors.success : theme.colors.danger}
                />

                <Divider />

                {/* Two rows instead of an inline equation: no wrapping at larger font sizes */}
                <BreakdownRow label={terms.netBalance} onClick={() => setActiveSheet("balance")}>
                    <Amount value={totalBalance} currency={currency} fontSize={FONT.body} fontWeight={700} hideSymbol />
                </BreakdownRow>

                <BreakdownRow
                    label={terms.upcomingPayments}
                    onClick={hasFutureExpenses ? () => setActiveSheet("upcoming") : undefined}
                >
                    <Amount
                        value={-futureExpensesTotal}
                        currency={currency}
                        fontSize={FONT.body}
                        fontWeight={700}
                        color={theme.colors.danger}
                        signed
                        hideSymbol
                    />
                </BreakdownRow>
            </Card>

            {/* 3. Daily spending chart (rendered only when data is provided) */}
            {hasChart && (
                <Card style={{ ...cardBase, gap: 12, padding: "16px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", ...secondaryText, fontSize: FONT.caption }}>
                        <span>{terms.dailySpending}</span>
                        <span>{`Last ${dailySpending!.length} days`}</span>
                    </div>
                    <DailySpendChart data={dailySpending!} limit={dailyBudgetLimit} />
                    <span style={{ ...secondaryText, fontSize: FONT.caption }}>{terms.dashedLineIsLimit}</span>
                </Card>
            )}

            {/* Net Balance sheet (income & expenses) */}
            {activeSheet === "balance" && (
                <BottomSheet title={terms.netBalance} onClose={() => setActiveSheet(null)}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: "8px 0 16px" }}>
                        <StatTile
                            label={terms.income}
                            value={totalIncome}
                            currency={currency}
                            color={theme.colors.success}
                        />
                        <StatTile
                            label={terms.expenses}
                            value={-totalOutcome}
                            currency={currency}
                            color={theme.colors.danger}
                        />
                    </div>
                </BottomSheet>
            )}

            {/* Upcoming Payments sheet */}
            {activeSheet === "upcoming" && (
                <BottomSheet title={terms.upcomingPayments} onClose={() => setActiveSheet(null)}>
                    {rows.map((row, idx) => (
                        <div key={row.key}>
                            {idx > 0 && <Divider inset={68} />}
                            <ListRow
                                avatar={
                                    row.avatar.kind === "shop" ? (
                                        <ShopAvatar shopName={row.avatar.name} size={40} />
                                    ) : (
                                        <Avatar name={row.avatar.name} color={row.avatar.color!} icon={row.avatar.icon} />
                                    )
                                }
                                title={row.title}
                                subtitle={row.subtitle}
                                right={<Amount value={row.amount} currency={row.currency} fontSize={15} signed />}
                            />
                        </div>
                    ))}
                </BottomSheet>
            )}
        </div>
    );
};

const rowButtonStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 12,
    width: "100%",
    padding: 0,
    margin: 0,
    border: "none",
    background: "transparent",
    color: "inherit",
    font: "inherit",
    textAlign: "left",
};
