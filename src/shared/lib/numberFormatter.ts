import type {Money} from "../../entities/money/money.ts";

export type FractionDigits = 'round' | 'actual';

// Formats a number to always show the specified number of decimal places with local grouping separators
export const formatCurrencyValue = (value: number | Money, format: FractionDigits, locale: string = 'ru-RU'): string => {

    const maximumFractionDigits = format == 'round'? 0 : 2;
    const amount = typeof value === "number" ? value : value.amount;
    
    return amount.toLocaleString(locale, {
        maximumFractionDigits
    });
};

/** Short form for tight spots (axis labels, the centre of a donut): 950, 12k, 4M, 12.5M. */
export const formatCompact = (value: number): string => {
    const abs = Math.abs(value);
    const trim = (n: number): string => n.toFixed(1).replace(/\.0$/, "");

    if (abs >= 1_000_000_000) return `${trim(value / 1_000_000_000)}B`;
    if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`;
    if (abs >= 1_000) return `${trim(value / 1_000)}k`;
    return String(Math.round(value));
};
