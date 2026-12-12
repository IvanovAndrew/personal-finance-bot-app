import type {MoneyResponse} from "../dto.ts";
import type {Currency, Money} from "../../entities/money/money.ts";

export function toMoney(
    dto: MoneyResponse,
    currencies: Currency[]
): Money {
    const currency = currencies.find(c => c.name === dto.currency);

    if (!currency) {
        throw new Error(`Unknown currency: ${dto.currency}`);
    }
    return {
        amount: dto.amount,
        currency,
    };
}