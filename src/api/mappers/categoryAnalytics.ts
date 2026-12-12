import type {CategoryAnalyticsResponse} from "../dto.ts";
import type { CategoryAnalytics } from "../../domain/analytics.ts";
import {toMoney} from "./money.ts";
import type { Currency } from "../../entities/money/money.ts";
import type {Category} from "../../entities/category/category.ts";

export function toCategoryAnalytics(
    dto: CategoryAnalyticsResponse,
    categories: Category[],
    currencies: Currency[]
): CategoryAnalytics {
    
    const category = categories.find(c => c.code === dto.category) || categories[0];
    return {
        category: category,
        total: toMoney(dto.total, currencies),
        subCategories: dto.subCategories.map(subDto => ({
            subCategory: category.subCategories.find(sc => sc.code === subDto.subCategory) || null,
            total: toMoney(subDto.total, currencies)
        }))
    }
}
