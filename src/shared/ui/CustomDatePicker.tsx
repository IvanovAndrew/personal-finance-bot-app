import "react-datepicker/dist/react-datepicker.css";

import { Calendar, ChevronDown } from "lucide-react";
import React, { type CSSProperties } from "react";
import DatePicker from "react-datepicker";

import { datePickerStyles } from "../../app/App.styles.ts";
import { EARLIEST_DATA_DATE } from "../../constants/data.ts";
import { chipStyle } from "./uiStyles.ts";
import {theme} from "../theme/theme.ts";

interface CustomDatePickerProps {
    selectedDate: Date;
    onChange: (date: Date) => void;
    showMonthPicker?: boolean;
    maxDate?: Date;
    /** Replaces the default pill (the analytics header uses an outlined one with a chevron). */
    chipStyleOverride?: CSSProperties;
    showChevron?: boolean;
}

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
                                                                      selectedDate,
                                                                      onChange,
                                                                      showMonthPicker = false,
                                                                      maxDate = new Date(),
                                                                      chipStyleOverride,
                                                                      showChevron = false,
                                                                  }) => {
    return (
        <div style={{ position: "relative", width: "100%", zIndex: 1000 }}>
            <style>{datePickerStyles.popupThemeCss as string}</style>

            <DatePicker
                selected={selectedDate}
                onChange={(date: Date | null) => date && onChange(date)}
                dateFormat={showMonthPicker ? "MMMM yyyy" : "dd.MM.yyyy"}
                minDate={EARLIEST_DATA_DATE}
                maxDate={maxDate}
                showMonthYearPicker={showMonthPicker}
                popperPlacement="bottom-start"
                customInput={
                    <button type="button" style={chipStyleOverride ?? chipStyle()}>
                        <Calendar size={15} color={theme.colors.primary} />
                        <span>
                            {selectedDate.toLocaleDateString(
                                "en-US",
                                showMonthPicker
                                    ? { month: "long", year: "numeric" }
                                    : { month: "long", day: "numeric", year: "numeric" }
                            )}
                        </span>
                        {showChevron && <ChevronDown size={14} color={theme.colors.textSecondary} />}
                    </button>
                }
            />
        </div>
    );
};
