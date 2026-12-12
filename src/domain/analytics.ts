import type { Money } from "../entities/money/money.ts";
import type {Category, SubCategory} from "../entities/category/category.ts";

export interface SubCategoryAnalytics {
    subCategory: SubCategory | null;
    total: Money;
}

export interface CategoryAnalytics {
    category: Category;
    total: Money;
    subCategories: SubCategoryAnalytics[];
}

export interface MonthlySubCategoryAnalytics {
    subCategory: SubCategory | null;
    total: Money;
}

export interface MonthlyCategoryAnalytics {
    category: Category;
    total: Money;
    subCategories: MonthlySubCategoryAnalytics[];
}

export interface MonthAnalytics {
    month: string;
    total: Money;
    totalOutcome: Money;
    realOutcomeTotal: Money;
    totalIncome: Money;
    outcomeCategories: MonthlyCategoryAnalytics[];
    incomeCategories: MonthlyCategoryAnalytics[];
}

export interface MonthlyAnalytics {
    months: MonthAnalytics[];
}