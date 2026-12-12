
export interface Money {
    amount: number;
    currency: Currency;
}

export const addMoney = (left: Money, right: Money): Money => {
    if (left.currency.name !== right.currency.name) {
        throw new Error(`Cannot add ${right.currency.name} to ${left.currency.name}`);
    }

    return { amount: left.amount + right.amount, currency: left.currency };
};

export const negateMoney = (money: Money): Money => ({
    ...money,
    amount: -money.amount,
});

export const subtractMoney = (left: Money, right: Money): Money => addMoney(left, negateMoney(right));

export interface Currency {
    name: string;
    symbol: string;
    format: string;
    isPopular: boolean;
}