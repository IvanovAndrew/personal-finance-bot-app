import { type FC, useMemo, useState } from "react";

import { NOT_EVERYDAY_OUTCOME_CATEGORIES, SAVINGS_CATEGORY_CODE } from "../../../constants/categories.ts";
import { getCategoryMeta } from "../../../shared/categories/categoryUtils.ts";
import { formatCurrencyValue } from "../../../shared/lib/numberFormatter.ts";
import { AnalyticsRow } from "./AnalyticsRow.tsx";
import { ListGroup } from "../../../shared/ui/Card.tsx";
import { DonutChart } from "./DonutChart.tsx";
import type {MonthMode} from "../../../domain/analyticUtils.ts";
import type {MonthAnalytics} from "../../../domain/analytics.ts";
import type {Currency, Money} from "../../../entities/money/money.ts";
import type {Category} from "../../../entities/category/category.ts";

interface ExpensesBreakdownGridProps {
    activeMonth: MonthAnalytics;
    viewMode: MonthMode;
    outcomeCategories?: Category[];
    incomeCategories?: Category[];
    activeMonthValues: { income: Money; outcome: Money };
    currency: Currency;
}

export const ExpensesBreakdownGrid: FC<ExpensesBreakdownGridProps> = ({
                                                                          activeMonth,
                                                                          viewMode,
                                                                          outcomeCategories,
                                                                          activeMonthValues,
                                                                          currency,
                                                                      }) => {
    const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

    const formatAmount = (val: Money) => `${formatCurrencyValue(val, 'round')} ${currency.symbol}`;

    const filteredCategories = useMemo(
        () =>
            activeMonth.outcomeCategories
                .filter((cat) => {
                    if (viewMode === "real") return cat.category?.code !== SAVINGS_CATEGORY_CODE;
                    if (viewMode === "everyday") return !NOT_EVERYDAY_OUTCOME_CATEGORIES.has(cat.category?.code);
                    return true;
                })
                .sort((a, b) => b.total.amount - a.total.amount),
        [activeMonth, viewMode]
    );

    const rows = filteredCategories.map((cat) => {
        const meta = getCategoryMeta(outcomeCategories, cat.category?.code);
        const percent = activeMonthValues.outcome.amount > 0 ? (cat.total.amount / activeMonthValues.outcome.amount) * 100 : 0;
        return { cat, meta, percent, color: meta.color || "#9E9E9E" };
    });

    const segments = rows.map((r) => ({ code: r.meta.code, percent: r.percent, color: r.color }));

    const handlePrev = () => {
        if (filteredCategories.length === 0) return;
        const currentIndex = filteredCategories.findIndex((c) => c.category.code === selectedCategory?.code);

        if (currentIndex === -1 || currentIndex === 0) {
            setSelectedCategory(filteredCategories[filteredCategories.length - 1].category);
        } else {
            setSelectedCategory(filteredCategories[currentIndex - 1].category);
        }
    };

    const handleNext = () => {
        if (filteredCategories.length === 0) return;
        const currentIndex = filteredCategories.findIndex((c) => c.category.code === selectedCategory?.code);

        if (currentIndex === -1 || currentIndex === filteredCategories.length - 1) {
            setSelectedCategory(filteredCategories[0].category);
        } else {
            setSelectedCategory(filteredCategories[currentIndex + 1].category);
        }
    };

    const selectedCat = filteredCategories.find((cat) => cat.category.code === selectedCategory?.code);
    const selectedMeta = selectedCat ? getCategoryMeta(outcomeCategories, selectedCat.category?.code) : null;

    const donutTitle = selectedMeta ? selectedMeta.name : "Total";
    const donutAmount = selectedCat ? formatAmount(selectedCat.total) : formatAmount(activeMonthValues.outcome);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <DonutChart
                segments={segments}
                totalText={donutAmount}
                titleText={donutTitle}
                selectedCode={selectedCat?.category?.code}
                onSelectSegment={(code) => {
                    setSelectedCategory(code
                        ? filteredCategories.find((cat) => cat.category.code === code)?.category ?? null
                        : null);
                }}
                onPrevSegment={handlePrev}
                onNextSegment={handleNext}
            />

            <ListGroup>
                {rows.map((r) => (
                    <AnalyticsRow
                        key={r.cat.category.code}
                        name={r.meta.name}
                        icon={r.meta.icon}
                        color={r.color}
                        share={r.percent / 100}
                        total={r.cat.total}
                        onClick={() =>
                            setSelectedCategory((prev) => (prev === r.cat.category ? null : r.cat.category))
                        }
                    />
                ))}
            </ListGroup>
        </div>
    );
};
