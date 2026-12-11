import { describe, expect, it } from "vitest";

import type { MonthlyAnalyticsResponse } from "../dto.ts";
import { toMonthlyAnalytics } from "./monthlyAnalytics.ts";

describe("toMonthlyAnalytics", () => {
    it("converts nested money responses to domain amounts", () => {
        const dto: MonthlyAnalyticsResponse = {
            currency: "AMD",
            months: [{
                month: "2026-12",
                total: 120,
                totalOutcome: 100,
                realOutcomeTotal: 90,
                totalIncome: 120,
                outcomeCategories: [{
                    category: "food",
                    total: { amount: 80, currency: "AMD" },
                    subCategories: [{ subCategory: "groceries", total: { amount: 50, currency: "AMD" } }],
                }],
                incomeCategories: [{
                    category: "salary",
                    total: { amount: 120, currency: "AMD" },
                    subCategories: [],
                }],
            }],
        };

        const currency = { name: "AMD", symbol: "֏", format: "C0", isPopular: true };
        expect(toMonthlyAnalytics(dto, [currency])).toEqual({
            currency: "AMD",
            months: [{
                month: "2026-12",
                total: { amount: 120, currency },
                totalOutcome: { amount: 100, currency },
                realOutcomeTotal: { amount: 90, currency },
                totalIncome: { amount: 120, currency },
                outcomeCategories: [{
                    category: "food",
                    total: { amount: 80, currency },
                    subCategories: [{ subCategory: "groceries", total: { amount: 50, currency } }],
                }],
                incomeCategories: [{
                    category: "salary",
                    total: { amount: 120, currency },
                    subCategories: [],
                }],
            }],
        });
    });
});
