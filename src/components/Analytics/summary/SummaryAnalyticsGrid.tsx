import { type CSSProperties, type FC, type ReactNode, useMemo, useState } from "react";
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
import { Amount } from "../../Amount.tsx";
import { Avatar } from "../../Avatar.tsx";
import { BottomSheet } from "../../../shared/ui/BottomSheet.tsx";
import { Card, Divider } from "../../../shared/ui/Card.tsx";
import { formatDayMonth } from "../../../utils/dateformatter.ts";
import { ListRow } from "../../ListRow.tsx";
import { LoadingData } from "../../../shared/ui/LoadingData.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { ShopAvatar } from "../../ShopAvatar.tsx";
import { StatTile } from "../../StatTile.tsx";
import { buildFutureExpenseRows } from "./summaryAnalytics.ts";

interface SummaryAnalyticsGridProps {
    currency: Currency;
    summary: SummaryResponse | null;
    categories: Category[];
    isLoading: boolean;
}

type ActiveSheet = "upcoming" | "balance" | "safe" | null;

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
        todayOutcome,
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
    const balanceColor = totalBalance >= 0 ? theme.colors.success : theme.colors.danger;

    const remainingToday = dailyBudgetLimit - todayOutcome;
    const isOverToday = remainingToday < 0;
    const paydayLabel = formatDayMonth(parseDateKey(payday));
    const daysLabel = `${daysUntilPayday} ${daysUntilPayday === 1 ? "day" : "days"}`;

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
                        {terms.financialOverview}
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
                            {terms.netBalance}
                        </span>
                        <Amount
                            value={totalBalance}
                            currency={currency}
                            fontSize={32}
                            fontWeight={700}
                            color={balanceColor}
                            symbolColor={balanceColor}
                            symbolScale={0.75}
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
                            <span style={secondaryText}>{terms.afterUpcoming}</span>
                        </div>
                    </div>

                    <SpentRing percent={spentPercent} isOverBudget={isOverBudget} />
                </div>
            </Card>

            {/* 2. 2x2 metric grid: Safe to spend / Future expenses / Days left / Daily limit */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {/* Top-left: Safe to spend */}
                <Card
                    onClick={() => setActiveSheet("safe")}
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
                        {terms.futureExpenses}
                    </span>
                    <Amount
                        value={futureExpensesTotal}
                        currency={currency}
                        fontSize={22}
                        fontWeight={700}
                        color={theme.colors.danger}
                    />
                    {hasFutureExpenses && (
                        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: theme.colors.textSecondary }}>
                            <span>See details</span>
                            <ChevronRight size={14} />
                        </div>
                    )}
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
                        <span style={{ fontSize: 16, fontWeight: 700, color: theme.colors.textPrimary }}>
                            {daysLabel}
                        </span>
                        <span style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                            left · till {paydayLabel}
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
                        <span style={{ fontSize: 12, color: isOverToday ? theme.colors.danger : theme.colors.textSecondary }}>
                            {isOverToday ? terms.overToday : terms.leftToday}:{" "}
                            <Amount
                                value={Math.abs(remainingToday)}
                                currency={currency}
                                fontSize={12}
                                fontWeight={600}
                                color={isOverToday ? theme.colors.danger : theme.colors.success}
                                symbolColor={isOverToday ? theme.colors.danger : theme.colors.success}
                                hideSymbol
                            />
                        </span>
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
                        {terms.budgetProgress}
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
                        <span style={secondaryText}>{terms.spent}:</span>
                        <Amount
                            value={totalOutcome}
                            currency={currency}
                            fontSize={13}
                            fontWeight={600}
                            color={theme.colors.textPrimary}
                        />
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={secondaryText}>{terms.remaining}:</span>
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
                onClick={() => setActiveSheet("safe")}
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
                        background: isOverBudget ? theme.colors.dangerLight : theme.colors.warningLight,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                    }}
                >
                    <Lightbulb
                        size={20}
                        color={isOverBudget ? theme.colors.danger : theme.colors.warning}
                    />
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: theme.colors.textPrimary }}>
                        {isOverBudget ? "Over planned budget" : "You're on track!"}
                    </span>
                    <span style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                        {isOverBudget ? (
                            <>
                                Upcoming payments exceed your balance by{" "}
                                <Amount value={-realFreeMoney} currency={currency} fontSize={13} fontWeight={600} color={theme.colors.danger} />
                            </>
                        ) : (
                            <>
                                You can spend about{" "}
                                <Amount value={dailyBudgetLimit} currency={currency} fontSize={13} fontWeight={600} color={theme.colors.textPrimary} /> a
                                day until {paydayLabel}
                            </>
                        )}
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

            {/* Safe to spend = net balance - upcoming payments */}
            {activeSheet === "safe" && (
                <BottomSheet title={terms.safeToSpend} onClose={() => setActiveSheet(null)}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "8px 0 16px" }}>
                        <SheetRow label={terms.netBalance}>
                            <Amount value={totalBalance} currency={currency} fontSize={16} />
                        </SheetRow>
                        <SheetRow
                            label={terms.upcomingPayments}
                            onClick={hasFutureExpenses ? () => setActiveSheet("upcoming") : undefined}
                        >
                            <Amount value={-futureExpensesTotal} currency={currency} fontSize={16} color={theme.colors.danger} signed />
                        </SheetRow>
                        <Divider />
                        <SheetRow label={terms.safeToSpend} strong>
                            <Amount value={realFreeMoney} currency={currency} fontSize={18} color={statusColor} />
                        </SheetRow>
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

/** Label on the left, amount on the right; tappable when it opens something. */
const SheetRow: FC<{ label: string; strong?: boolean; onClick?: () => void; children: ReactNode }> = ({
    label,
    strong = false,
    onClick,
    children,
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 12,
            width: "100%",
            padding: 0,
            border: "none",
            background: "transparent",
            font: "inherit",
            color: "inherit",
            textAlign: "left",
            cursor: onClick ? "pointer" : "default",
        }}
    >
        <span style={{ fontSize: 16, color: strong ? theme.colors.textPrimary : theme.colors.textSecondary, fontWeight: strong ? 600 : 400 }}>
            {label}
            {onClick && <ChevronRight size={14} style={{ marginLeft: 4, verticalAlign: "-2px" }} />}
        </span>
        {children}
    </button>
);
