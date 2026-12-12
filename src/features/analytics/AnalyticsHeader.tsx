import { ChevronDown } from "lucide-react";
import React, { useState } from "react";

import { CustomDatePicker } from "../../shared/ui/CustomDatePicker";
import { headerChipStyle } from "../../shared/ui/uiStyles.ts";
import type {Currency} from "../../entities/money/money.ts";
import {theme} from "../../shared/theme/theme.ts";
import {CurrencyDropdown} from "../../entities/money/CurrencyDropdown.tsx";

interface AnalyticsHeaderProps {
    selectedDate: Date;
    onDateChange: (date: Date) => void;
    selectedCurrency: Currency;
    currencies: Currency[];
    onCurrencyChange: (currency: Currency) => void;
    showMonthPicker?: boolean;
}

export const AnalyticsHeader: React.FC<AnalyticsHeaderProps> = ({
                                                                    selectedDate,
                                                                    onDateChange,
                                                                    selectedCurrency,
                                                                    currencies,
                                                                    onCurrencyChange,
                                                                    showMonthPicker = true,
                                                                }) => {
    const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "4px 0 14px 0",
                position: "relative",
            }}
        >
            <div style={{ flex: "0 1 auto" }}>
                <CustomDatePicker
                    selectedDate={selectedDate}
                    onChange={onDateChange}
                    showMonthPicker={showMonthPicker}
                    chipStyleOverride={headerChipStyle()}
                    showChevron
                />
            </div>

            <div style={{ position: "relative" }}>
                <button
                    type="button"
                    onClick={() => setShowCurrencyPicker(!showCurrencyPicker)}
                    style={headerChipStyle()}
                >
                    <span>
                        {selectedCurrency.name} ({selectedCurrency.symbol})
                    </span>
                    <ChevronDown size={14} color={theme.colors.textSecondary} />
                </button>

                {showCurrencyPicker && (
                    <CurrencyDropdown
                        currencies={currencies}
                        setSelectedCurrency={onCurrencyChange}
                        setShowCurrencyPicker={setShowCurrencyPicker}
                    />
                )}
            </div>
        </div>
    );
};
