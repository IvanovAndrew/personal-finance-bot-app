import { describe, expect, it } from "vitest";

import type { Currency } from "../../entities/money/money.ts";
import type { Category } from "../../domain/category.ts";
import type { DailyExpensesResponse } from "../dto.ts";
import {toDailyExpenses} from "./dailyExpenses.ts";

const currencies: Currency[] = [
    { name: "AMD", symbol: "֏", format: "С0", isPopular: true },
];
const categories: Category[] = [{
    code: "food",
    name: "Food",
    isPopular: true,
    subCategories: [{ code: "groceries", name: "Groceries" }],
    icon: "",
    color: "",
}];

describe("toDailyExpenses", () => {
    it("maps shop and transaction amounts to Money while preserving day groups", () => {
        const dto: DailyExpensesResponse = {
            "2026-12-09": [{
                shop: "Market",
                date: "2026-12-09T12:30:00",
                total: 250,
                currency: "AMD",
                expenses: [{
                    isOutcome: true,
                    date: "2026-12-09T12:30:00",
                        category: "food",
                        subCategory: "groceries",
                    shop: "Market",
                    description: "Fruit",
                    amount: { amount: 250, currency: "AMD" },
                }],
            }],
        };

        const result = toDailyExpenses(dto, categories, currencies);
        const money = { amount: 250, currency: currencies[0] };

        expect(result["2026-12-09"][0]).toEqual({
            shop: "Market",
            date: "2026-12-09T12:30:00",
            total: money,
            expenses: [{
                isOutcome: true,
                date: "2026-12-09T12:30:00",
                category: categories[0],
                subCategory: categories[0].subCategories[0],
                shop: "Market",
                description: "Fruit",
                amount: money,
            }],
        });
    });

    it("fails explicitly for an unknown currency", () => {
        const dto: DailyExpensesResponse = {
            "2026-12-09": [{
                shop: "Market",
                date: "2026-12-09",
                total: 250,
                currency: "RUR",
                expenses: [],
            }],
        };

        expect(() => toDailyExpenses(dto, categories, currencies)).toThrow("Unknown currency: RUR");
    });
});
