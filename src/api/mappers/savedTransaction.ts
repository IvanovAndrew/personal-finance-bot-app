import type {SavedTransactionResponse} from "../dto.ts";
import {toMoney} from "./money.ts";
import type {SavedTransaction} from "../../domain/savedTransaction.ts";
import type {Currency} from "../../entities/money/money.ts";
import type {Category} from "../../entities/category/category.ts";

export function toSavedTransaction(
    dto: SavedTransactionResponse,
    categories: Category[],
    currencies: Currency[]
): SavedTransaction {

    let category = categories.find(c => c.code === dto.category) || categories[0]
    
    return {
        isOutcome: dto.isOutcome,
        date: dto.date,
        category: category,
        subCategory: category.subCategories.find(sc => sc.code === dto.subCategory) || null,
        shop: dto.shop || null,
        description: dto.description || null,
        amount: toMoney(dto.amount, currencies)
    };
}
