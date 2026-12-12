import { describe, expect, it } from "vitest";

import { addMoney, type Currency, type Money,negateMoney, subtractMoney } from "./money.ts";

const currency: Currency = { name: "AMD", symbol: "֏", format: "С0", isPopular: true };
const money = (amount: number): Money => ({ amount, currency });

describe("Money operations", () => {
    it("adds amounts and preserves their currency", () => {
        expect(addMoney(money(120), money(30))).toEqual(money(150));
    });

    it("negates the amount without mutating the original", () => {
        const value = money(120);

        expect(negateMoney(value)).toEqual(money(-120));
        expect(value).toEqual(money(120));
    });

    it("subtracts amounts", () => {
        expect(subtractMoney(money(120), money(30))).toEqual(money(90));
    });

    it("rejects amounts in different currencies", () => {
        const otherCurrency: Currency = { ...currency, name: "RUR" };

        expect(() => addMoney(money(120), { amount: 30, currency: otherCurrency })).toThrow(
            "Cannot add RUR to AMD"
        );
    });
});
