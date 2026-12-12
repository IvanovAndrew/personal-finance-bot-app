import type {Money} from "../entities/money/money.ts";

export interface FutureExpense {
    name: string;
    category: string;
    subCategory?: string | null;
    shop?: string | null;
    start: string;
    end: string;
    amount: Money;
}

export interface Budget {
    dailyLimit: Money;
    todayOutcome: Money;
    remainingToday: Money;
}

export interface Obligations {
    remaining: Money;
    upcoming: FutureExpense[];
}

export interface Period {
    start: Date;
    end: Date;
    today: Date;
    daysRemaining: number;
}

export interface Overview {
    period: Period;
    income: Money;
    expenses: Money;
    savings: Money;
    balance: Money;
    budget: Budget;
    obligations: Obligations;
}