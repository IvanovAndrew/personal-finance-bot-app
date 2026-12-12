import type {FC} from "react";
import {NBSP} from "../../constants/strings.ts";
import type {Money} from "../../entities/money/money.ts";
import {formatCurrencyValue, type FractionDigits} from "../../shared/lib/numberFormatter.ts";
import {theme} from "../../shared/theme/theme.ts";

interface AmountProps {
    value: Money;
    fontSize: number;
    fontWeight?: number;
    /** Colour of the number. The currency symbol stays muted. */
    color?: string;
    /** Prefix "+" / "−" and format the absolute value. */
    signed?: boolean;
    format?: FractionDigits;
    hideSymbol?: boolean;
    /** Color of the currency symbol. Default: muted. */
    symbolColor?: string;
    /** Size of the symbol relative to the number (1 = same size). */
    symbolScale?: number;
}

export const Amount: FC<AmountProps> = ({
                                            value,
                                            fontSize,
                                            fontWeight = 700,
                                            color = theme.colors.textPrimary,
                                            signed = false,
                                            format = 'actual',
                                            hideSymbol = false,
                                            symbolColor = theme.colors.textSecondary,
                                            symbolScale = 1,
                                        }) => {
    const {amount, currency} = value;
    const prefix = signed ? (amount > 0 ? "+" : amount < 0 ? "−" : "") : "";
    const shown = signed ? Math.abs(amount) : amount;

    return (
        <span
            style={{
                fontSize: fontSize,
                fontWeight: fontWeight,
                color,
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
            }}
        >
            {prefix}
            {formatCurrencyValue(shown, format)}
            {!hideSymbol && (
                <span style={{
                    color: symbolColor,
                    fontWeight: 600,
                    fontSize: symbolScale === 1 ? undefined : `${symbolScale}em`
                }}>
                    {NBSP}
                    {currency.symbol}
                </span>
            )}
        </span>
    );
};