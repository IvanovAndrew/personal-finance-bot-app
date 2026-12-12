import type { MonthlyAnalytics, MonthlyCategoryAnalytics } from "../../domain/analytics.ts";
import type {CategoryAnalyticsResponse, MonthlyAnalyticsResponse} from "../dto.ts";
import type { Currency } from "../../entities/money/money.ts";
import { toMoney } from "./money.ts";
import type {Category} from "../../entities/category/category.ts";

const mapCategory = (categoryAnalyticsResponse: CategoryAnalyticsResponse, currencies: Currency[], categories: Category[]): MonthlyCategoryAnalytics => {
    console.info("categoryAnalyticsResponse", categoryAnalyticsResponse);
    const category = categories.find(c => c.code == categoryAnalyticsResponse.category) || categories[0];
    console.info("category", category);
    return ({
            category: category,
            total: toMoney(categoryAnalyticsResponse.total, currencies),
            subCategories: categoryAnalyticsResponse.subCategories.map(subCategory => ({
                subCategory: category.subCategories.find(sc => sc.code == subCategory.subCategory) || null,
                total: toMoney(subCategory.total, currencies),
            })),
        });
}

export function toMonthlyAnalytics(dto: MonthlyAnalyticsResponse, currencies: Currency[], outcomeCategories: Category[], incomeCategories: Category[]): MonthlyAnalytics {

    return {
        months: dto.months.map(month => ({
            month: month.month,
            total: toMoney(month.total, currencies),
            totalOutcome: toMoney(month.totalOutcome, currencies),
            realOutcomeTotal: toMoney(month.realOutcomeTotal, currencies),
            totalIncome: toMoney(month.totalIncome, currencies),
            outcomeCategories: month.outcomeCategories.map(category => mapCategory(category, currencies, outcomeCategories)),
            incomeCategories: month.incomeCategories.map(category => mapCategory(category, currencies, incomeCategories)),
        })),
    };
}
