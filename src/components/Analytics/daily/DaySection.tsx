import { ChevronDown, ChevronRight } from "lucide-react";
import { type FC, useMemo, useState } from "react";

import { theme } from "../../../App.styles.ts";
import { type ShopExpensesDto } from "../../../services/api.ts";
import type { Category, Currency } from "../../../types/finance.ts";
import { Amount } from "../../Amount.tsx";
import { ListGroup } from "../../../shared/ui/Card.tsx";
import { ListRow } from "../../ListRow.tsx";
import { NoAvailableData } from "../../../shared/ui/NoAvailableData.tsx";
import { ShopAvatar } from "../../ShopAvatar.tsx";
import { TransactionRow } from "../../TransactionRow.tsx";

interface DaySectionProps {
    date: Date;
    currency: Currency;
    categories?: Category[];
    items: ShopExpensesDto[];
}

/** Formats date as "December 6, Sunday" to match the Daily timeline design. */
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

/** Extracts optional HH:MM time from shop DTO if present. */
const getShopTimeLabel = (shopExpenses: ShopExpensesDto): string | null => {
    const raw = (shopExpenses as ShopExpensesDto & { time?: string; createdAt?: string }).time
        ?? (shopExpenses as ShopExpensesDto & { time?: string; createdAt?: string }).createdAt;
    if (!raw) return null;

    // Already formatted as HH:MM
    if (/^\d{1,2}:\d{2}$/.test(raw)) return raw;

    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};

/** One day of the timeline: day header with weekday & total, followed by grouped shop rows. */
export const DaySection: FC<DaySectionProps> = ({ date, currency, categories = [], items }) => {
    const [expandedShops, setExpandedShops] = useState<Record<string, boolean>>({});

    const dayTotal = useMemo(() => items.reduce((acc, curr) => acc + curr.total, 0), [items]);

    const toggleShop = (shopName: string) => {
        setExpandedShops((prev) => ({ ...prev, [shopName]: !prev[shopName] }));
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Day header: "December 6, Sunday" on the left, day total on the right */}
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    padding: "4px 2px",
                }}
            >
                <span style={{ fontSize: 16, fontWeight: 700, color: theme.colors.textPrimary }}>
                    {formatDayWithWeekday(date)}
                </span>
                <Amount
                    value={dayTotal}
                    currency={currency}
                    fontSize={16}
                    fontWeight={600}
                    color={theme.colors.textPrimary}
                />
            </div>

            {items.length === 0 ? (
                <NoAvailableData text="No expenses recorded for this day" />
            ) : (
                <ListGroup inset={68}>
                    {items.map((shopExpenses) => {
                        const isExpanded = !!expandedShops[shopExpenses.shop];
                        const Chevron = isExpanded ? ChevronDown : ChevronRight;
                        const itemsCount = shopExpenses.expenses.length;
                        const countLabel = `${itemsCount} ${itemsCount === 1 ? "item" : "items"}`;
                        const timeLabel = getShopTimeLabel(shopExpenses);
                        const subtitle = timeLabel ? `${countLabel} • ${timeLabel}` : countLabel;

                        return (
                            <div key={shopExpenses.shop}>
                                <ListRow
                                    avatar={<ShopAvatar shopName={shopExpenses.shop} size={40} />}
                                    title={shopExpenses.shop}
                                    subtitle={subtitle}
                                    right={
                                        <Amount
                                            value={shopExpenses.total}
                                            currency={currency}
                                            fontSize={15}
                                            fontWeight={600}
                                        />
                                    }
                                    trailing={
                                        <Chevron
                                            size={16}
                                            color={theme.colors.textSecondary}
                                            style={{ flex: "0 0 auto" }}
                                        />
                                    }
                                    onClick={() => toggleShop(shopExpenses.shop)}
                                />

                                {isExpanded &&
                                    shopExpenses.expenses.map((item, idx) => (
                                        <TransactionRow
                                            key={`${item.shop}-${item.category}-${item.amount}-${idx}`}
                                            transaction={{
                                                shop: item.shop,
                                                category: item.category,
                                                subcategory: item.subCategory,
                                                description: item.description,
                                                amount: item.amount,
                                                isOutcome: true,
                                            }}
                                            categories={categories}
                                            currency={currency}
                                            isInsideGroup
                                        />
                                    ))}
                            </div>
                        );
                    })}
                </ListGroup>
            )}
        </div>
    );
};