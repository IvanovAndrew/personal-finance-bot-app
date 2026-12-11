import {type CSSProperties, type FC, type ReactNode, useMemo, useState} from "react";
import {Calendar, ChevronRight, Info, Lightbulb, ShieldCheck, Wallet,} from "lucide-react";

import {terms} from "../../../constants/strings.ts";
import {Avatar} from "../components/Avatar.tsx";
import {BottomSheet} from "../../../shared/ui/BottomSheet.tsx";
import {Card, Divider} from "../../../shared/ui/Card.tsx";
import {ListRow} from "../../../shared/ui/ListRow.tsx";
import {LoadingData} from "../../../shared/ui/LoadingData.tsx";
import {NoAvailableData} from "../../../shared/ui/NoAvailableData.tsx";
import {ShopAvatar} from "../../../shared/ui/ShopAvatar.tsx";
import {StatTile} from "../components/StatTile.tsx";
import type {Overview} from "../../../domain/overview.ts";
import {buildFutureExpenseRows} from "./overviewAnalytics.ts";
import {type Currency, negateMoney, subtractMoney} from "../../../domain/money.ts";
import type {Category} from "../../../domain/category.ts";
import {Amount} from "../../../shared/ui/Amount.tsx";
import {theme} from "../../../shared/theme/theme.ts";
import {SpentRing} from "./SpentRing.tsx";
import {PeriodBudgetProgress} from "./PeriodBudgetProgress.tsx";
import {parseDateKey} from "../daily/dates.ts";
import {formatDayMonth} from "../../../shared/lib/dateformatter.ts";

interface OverviewAnalyticsGridProps {
    currency: Currency;
    overview: Overview | null;
    categories: Category[];
    isLoading: boolean;
}

type ActiveSheet = "upcoming" | "balance" | "safe" | null;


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

/* ---------- Main component ---------- */

export const OverviewAnalyticsGrid: FC<OverviewAnalyticsGridProps> = ({
                                                                        overview,
                                                                        categories,
                                                                        isLoading,
                                                                    }) => {
    const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

    const rows = useMemo(
        () => buildFutureExpenseRows(
            categories,
            overview?.obligations.upcoming ?? []
        ),
        [categories, overview?.obligations.upcoming]
    );

    if (isLoading) {
        return <LoadingData text={"Loading data..."} />;
    }

    if (!overview) {
        return <NoAvailableData />;
    }

    const totalIncome = overview.income;
    const totalOutcome = overview.expenses;
    const totalBalance = overview.balance;

    const futureExpensesTotal = overview.obligations.remaining;
    const realFreeMoney = subtractMoney(totalBalance, futureExpensesTotal);

    const dailyBudgetLimit = overview.budget.dailyLimit;
    const remainingToday = overview.budget.remainingToday;

    // Spent percentage relative to available spending pool (spent + remaining free money)
    const availablePool = Math.max(totalOutcome.amount + Math.max(realFreeMoney.amount, 0), 0);
    const spentPercent =
        availablePool > 0
            ? (totalOutcome.amount / availablePool) * 100
            : totalOutcome.amount > 0
                ? 100
                : 0;
    const isOverBudget = realFreeMoney.amount < 0;
    const hasFutureExpenses = rows.length > 0;
    const statusColor = isOverBudget ? theme.colors.danger : theme.colors.success;
    const balanceColor = totalBalance.amount >= 0 ? theme.colors.success : theme.colors.danger;

    const isOverToday = remainingToday.amount < 0;
    const paydayLabel = formatDayMonth(overview.period.end);
    const daysLabel = `${overview.period.daysRemaining} ${overview.period.daysRemaining === 1 ? "day" : "days"}`;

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

            {/* 2. Budget and future-expense metrics */}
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
                            fontSize={16}
                            fontWeight={700}
                            color={theme.colors.textPrimary}
                        />
                        <span style={{ fontSize: 12, color: isOverToday ? theme.colors.danger : theme.colors.textSecondary }}>
                            {isOverToday ? terms.overToday : terms.leftToday}:{" "}
                            <Amount
                                value={remainingToday}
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
                            fontSize={13}
                            fontWeight={600}
                            color={theme.colors.textPrimary}
                        />
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={secondaryText}>{terms.remaining}:</span>
                        <Amount
                            value={realFreeMoney}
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
                                <Amount value={negateMoney(realFreeMoney)} fontSize={13} fontWeight={600} color={theme.colors.danger} />
                            </>
                        ) : (
                            <>
                                Your daily spending limit is{" "}
                                <Amount value={dailyBudgetLimit} fontSize={13} fontWeight={600} color={theme.colors.textPrimary} />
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
                            color={theme.colors.success}
                        />
                        <StatTile
                            label={terms.expenses}
                            value={negateMoney(totalOutcome)}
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
                            <Amount value={totalBalance} fontSize={16} />
                        </SheetRow>
                        <SheetRow
                            label={terms.upcomingPayments}
                            onClick={hasFutureExpenses ? () => setActiveSheet("upcoming") : undefined}
                        >
                            <Amount value={negateMoney(futureExpensesTotal)} fontSize={16} color={theme.colors.danger} signed />
                        </SheetRow>
                        <Divider />
                        <SheetRow label={terms.safeToSpend} strong>
                            <Amount value={realFreeMoney} fontSize={18} color={statusColor} />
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
                                right={<Amount value={row.amount} fontSize={15} signed />}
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
