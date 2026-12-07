import { type CSSProperties, type FC, useMemo, useState } from "react";
import {
    Calendar,
    ChevronRight,
    Info,
    Lightbulb,
    ShieldCheck,
    Wallet,
} from "lucide-react";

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

/* ---------- Circular progress indicator (e.g. "65% spent") ---------- */

const SpentRing: FC<{ percent: number; isOverBudget: boolean }> = ({ percent, isOverBudget }) => {
    const size = 84;
    const strokeWidth = 9;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.min(Math.max(percent, 0), 100);
    const offset = circumference - (clamped / 100) * circumference;
    const accentColor = isOverBudget ? theme.colors.danger : theme.colors.success;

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
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={TRACK_COLOR}
                    strokeWidth={strokeWidth}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    style={{ transition: "stroke-dashoffset 0.3s ease" }}
                />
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
                }}
            >
                <span style={{ fontSize: 16, fontWeight: 700, color: theme.colors.textPrimary }}>
                    {Math.round(percent)}%
                </span>
                <span style={{ fontSize: 11, color: theme.colors.textSecondary }}>spent</span>
            </div>
        </div>
    );
};

/* ---------- Linear progress bar for period budget ---------- */

const PeriodBudgetProgress: FC<{ percent: number; isOverBudget: boolean }> = ({
                                                                                  percent,
                                                                                  isOverBudget,
                                                                              }) => {
    const clamped = Math.min(Math.max(percent, 0), 100);
    const fillColor = isOverBudget ? theme.colors.danger : theme.colors.success;

    return (
        <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clamped)}
            style={{
                position: "relative",
                height: 10,
                borderRadius: 6,
                background: TRACK_COLOR,
                overflow: "hidden",
            }}
        >
            <div
                style={{
                    height: "100%",
                    width: `${clamped}%`,
                    background: fillColor,
                    borderRadius: 6,
                    transition: "width 0.3s ease",
                }}
            />
        </div>
    );
};

/* ---------- Main component ---------- */

export const SummaryAnalyticsGrid: FC<SummaryAnalyticsGridProps> = ({
                                                                        currency,
                                                                        summary,
                                                                        categories,
                                                                        isLoading,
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
        daysUntilPayday,
        payday,
    } = summary;

    // Spent percentage relative to available spending pool (spent + remaining free money)
    const availablePool = Math.max(totalOutcome + Math.max(realFreeMoney, 0), 0);
    const spentPercent =
        availablePool > 0
            ? (totalOutcome / availablePool) * 100
            : totalOutcome > 0
                ? 100
                : 0;
    const isOverBudget = realFreeMoney < 0;
    const hasFutureExpenses = rows.length > 0;
    const statusColor = isOverBudget ? theme.colors.danger : theme.colors.success;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* 1. Financial overview */}
            <Card style={{ ...cardBase, padding: 18, gap: 10 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}
                >
                    <span style={{ fontSize: 16, fontWeight: 600, color: theme.colors.textPrimary }}>
                        Financial overview
                    </span>
                    <button
                        type="button"
                        onClick={() => setActiveSheet("balance")}
                        aria-label="Balance breakdown"
                        style={iconButtonStyle}
                    >
                        <Info size={18} color={theme.colors.textSecondary} />
                    </button>
                </div>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                    }}
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                        <span style={{ ...secondaryText, fontSize: 13 }}>
                            Expected balance at end of period
                        </span>
                        <Amount
                            value={totalBalance}
                            currency={currency}
                            fontSize={32}
                            fontWeight={700}
                            color={statusColor}
                        />
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                flexWrap: "wrap",
                                fontSize: 13,
                            }}
                        >
                            <Amount
                                value={realFreeMoney}
                                currency={currency}
                                fontSize={13}
                                fontWeight={600}
                                color={statusColor}
                                signed
                            />
                            <span style={secondaryText}>after all planned expenses</span>
                        </div>
                    </div>

                    <SpentRing percent={spentPercent} isOverBudget={isOverBudget} />
                </div>
            </Card>

            {/* 2. 2x2 metric grid: Safe to spend / Future expenses / Days left / Daily limit */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {/* Top-left: Safe to spend */}
                <Card
                    onClick={() => setActiveSheet("balance")}
                    style={{
                        ...cardBase,
                        padding: 16,
                        gap: 8,
                        cursor: "pointer",
                    }}
                >
                    <Wallet size={20} color={theme.colors.success} />
                    <span style={{ ...secondaryText, fontSize: 14, marginTop: 2 }}>
                        {terms.safeToSpend}
                    </span>
                    <Amount
                        value={realFreeMoney}
                        currency={currency}
                        fontSize={22}
                        fontWeight={700}
                        color={statusColor}
                    />
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 13,
                            color: theme.colors.textSecondary,
                        }}
                    >
                        <span>≈</span>
                        <Amount
                            value={dailyBudgetLimit}
                            currency={currency}
                            fontSize={13}
                            fontWeight={500}
                            color={theme.colors.textSecondary}
                        />
                        <span>/ day</span>
                        <Info size={14} color={theme.colors.textSecondary} style={{ marginLeft: 2 }} />
                    </div>
                </Card>

                {/* Top-right: Future expenses */}
                <Card
                    onClick={hasFutureExpenses ? () => setActiveSheet("upcoming") : undefined}
                    style={{
                        ...cardBase,
                        padding: 16,
                        gap: 8,
                        cursor: hasFutureExpenses ? "pointer" : "default",
                    }}
                >
                    <Calendar size={20} color={theme.colors.danger} />
                    <span style={{ ...secondaryText, fontSize: 14, marginTop: 2 }}>
                        Future expenses
                    </span>
                    <Amount
                        value={futureExpensesTotal}
                        currency={currency}
                        fontSize={22}
                        fontWeight={700}
                        color={theme.colors.danger}
                    />
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 13,
                            color: theme.colors.textSecondary,
                        }}
                    >
                        <span>→ See details</span>
                        <ChevronRight size={14} />
                    </div>
                </Card>

                {/* Bottom-left: Days left */}
                <Card
                    style={{
                        ...cardBase,
                        padding: 16,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                    }}
                >
                    <Calendar size={22} color={theme.colors.success} style={{ flexShrink: 0 }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ fontSize: 15, fontWeight: 600, color: theme.colors.textPrimary }}>
                            {daysUntilPayday} days
                        </span>
                        <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>
                            left
                        </span>
                    </div>
                </Card>

                {/* Bottom-right: Daily limit */}
                <Card
                    style={{
                        ...cardBase,
                        padding: 16,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                    }}
                >
                    <ShieldCheck size={22} color={theme.colors.success} style={{ flexShrink: 0 }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                        <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>
                            Daily limit
                        </span>
                        <Amount
                            value={dailyBudgetLimit}
                            currency={currency}
                            fontSize={16}
                            fontWeight={700}
                            color={theme.colors.textPrimary}
                        />
                    </div>
                </Card>
            </div>

            {/* 3. Budget progress */}
            <Card style={{ ...cardBase, padding: 18, gap: 12 }}>
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}
                >
                    <span style={{ fontSize: 16, fontWeight: 600, color: theme.colors.textPrimary }}>
                        Budget progress
                    </span>
                    <span style={{ fontSize: 16, fontWeight: 700, color: theme.colors.textPrimary }}>
                        {Math.round(spentPercent)}%
                    </span>
                </div>

                <PeriodBudgetProgress percent={spentPercent} isOverBudget={isOverBudget} />

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        fontSize: 13,
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={secondaryText}>Spent:</span>
                        <Amount
                            value={totalOutcome}
                            currency={currency}
                            fontSize={13}
                            fontWeight={600}
                            color={theme.colors.textPrimary}
                        />
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={secondaryText}>Remaining:</span>
                        <Amount
                            value={realFreeMoney}
                            currency={currency}
                            fontSize={13}
                            fontWeight={600}
                            color={theme.colors.textPrimary}
                        />
                    </div>
                </div>
            </Card>

            {/* 4. Status callout card */}
            <Card
                onClick={() => setActiveSheet("balance")}
                style={{
                    ...cardBase,
                    padding: 16,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    cursor: "pointer",
                }}
            >
                <div
                    style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        background: isOverBudget
                            ? "rgba(255, 90, 82, 0.14)"
                            : "rgba(250, 204, 21, 0.14)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                    }}
                >
                    <Lightbulb
                        size={20}
                        color={isOverBudget ? theme.colors.danger : "#FACC15"}
                    />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: theme.colors.textPrimary }}>
                        {isOverBudget ? "Over planned budget" : "You're on track!"}
                    </span>
                </div>

                <ChevronRight size={18} color={theme.colors.textSecondary} style={{ flexShrink: 0 }} />
            </Card>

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
                                        <Avatar
                                            name={row.avatar.name}
                                            color={row.avatar.color!}
                                            icon={row.avatar.icon}
                                        />
                                    )
                                }
                                title={row.title}
                                subtitle={row.subtitle}
                                right={<Amount value={row.amount} currency={currency} fontSize={15} signed />}
                            />
                        </div>
                    ))}
                </BottomSheet>
            )}
        </div>
    );
};

const iconButtonStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
    margin: 0,
    border: "none",
    background: "transparent",
    cursor: "pointer",
};