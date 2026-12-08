import type { FC } from "react";

import { theme } from "../App.styles.ts";
import { NBSP } from "../constants/strings.ts";
import type { Currency } from "../types/finance.ts";
import {formatCurrencyValue, type FractionDigits} from "../utils/numberformatter.ts";

interface AmountProps {
    value: number;
    currency: Currency;
    fontSize: number;
    fontWeight?: number;
    /** Colour of the number. The currency symbol stays muted. */
    color?: string;
    /** Prefix "+" / "−" and format the absolute value. */
    signed?: boolean;
    format?: FractionDigits;
    hideSymbol?: boolean;
    /** Colour of the currency symbol. Default: muted. */
    symbolColor?: string;
    /** Size of the symbol relative to the number (1 = same size). */
    symbolScale?: number;
}

export const Amount: FC<AmountProps> = ({
                                            value,
                                            currency,
                                            fontSize,
                                            fontWeight = 700,
                                            color = theme.colors.textPrimary,
                                            signed = false,
                                            format = 'actual',
                                            hideSymbol = false,
                                            symbolColor = theme.colors.textSecondary,
                                            symbolScale = 1,
                                        }) => {
    const prefix = signed ? (value > 0 ? "+" : value < 0 ? "−" : "") : "";
    const shown = signed ? Math.abs(value) : value;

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
                <span style={{ color: symbolColor, fontWeight: 600, fontSize: symbolScale === 1 ? undefined : `${symbolScale}em` }}>
                    {NBSP}
                    {currency.symbol}
                </span>
            )}
        </span>
    );
};
