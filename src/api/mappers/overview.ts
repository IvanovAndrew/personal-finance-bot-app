import type {OverviewResponse, PeriodResponse} from "../dto.ts";
import type {Overview, Period} from "../../domain/overview.ts";
import {toMoney} from "./money.ts";
import type {Currency} from "../../entities/money/money.ts";
import {parseDateKey} from "../../features/analytics/daily/dates.ts";

function toPeriod(period: PeriodResponse): Period {
    return {
        start: parseDateKey(period.start),
        end: parseDateKey(period.end),
        today: parseDateKey(period.today),
        daysRemaining: period.daysRemaining,
    };
}

export function toOverview(
    dto: OverviewResponse,
    currencies: Currency[]
): Overview {
    return {
        period: toPeriod(dto.period),
        income: toMoney(dto.income, currencies),
        expenses: toMoney(dto.expenses, currencies),
        savings: toMoney(dto.savings, currencies),
        balance: toMoney(dto.balance, currencies),
        budget: {
            dailyLimit: toMoney(dto.budget.dailyLimit, currencies),
            todayOutcome: toMoney(dto.budget.todayOutcome, currencies),
            remainingToday: toMoney(dto.budget.remainingToday, currencies),
        },
        obligations: {
            remaining: toMoney(dto.obligations.remaining, currencies),
            upcoming: dto.obligations.upcoming.map(x => ({
                name: x.name,
                category: x.category,
                subCategory: x.subCategory,
                shop: x.shop,
                start: x.start,
                end: x.end,
                amount: toMoney(x.amount, currencies),
            })),
        },
    };
}