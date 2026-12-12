import type { Currency } from "../../entities/money/money.ts";
import type { DailyExpensesResponse, ShopExpensesResponse } from "../dto.ts";
import { toMoney } from "./money.ts";
import {toSavedTransaction} from "./savedTransaction.ts";
import type {DailyExpenses, ShopExpenses} from "../../domain/savedTransaction.ts";
import type {Category} from "../../entities/category/category.ts";

export const toShopExpenses = (dto: ShopExpensesResponse, categories: Category[], currencies: Currency[]): ShopExpenses => ({
    shop: dto.shop,
    date: dto.date,
    total: toMoney(dto.total, currencies),
    positions: dto.positions.map(position => toSavedTransaction(position, categories, currencies)),
});

export function toDailyExpenses(dto: DailyExpensesResponse, categories: Category[], currencies: Currency[]): DailyExpenses {
    return Object.fromEntries(
        Object.entries(dto).map(([date, shops]) => [date, shops.map(shop => toShopExpenses(shop, categories, currencies))])
    );
}
