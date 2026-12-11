import type { Money } from "./money.ts";
import type {Category, SubCategory} from "./category.ts";

export interface ShopExpenses {
    shop: string;
    date: string;
    total: Money;
    positions: SavedTransaction[];
}

export type DailyExpenses = Record<string, ShopExpenses[]>;

export interface SavedTransaction {
    isOutcome: boolean;
    date: string;
    category: Category;
    subCategory?: SubCategory | null;
    shop?: string | null;
    description?: string | null;
    amount: Money;
}