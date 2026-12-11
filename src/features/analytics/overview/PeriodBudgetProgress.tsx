import type {FC} from "react";
import {theme} from "../../../shared/theme/theme.ts";

const TRACK_COLOR = "rgba(255, 255, 255, 0.08)";

/* ---------- Linear progress bar for period budget ---------- */
export const PeriodBudgetProgress: FC<{ percent: number; isOverBudget: boolean }> = ({
                                                                                         percent,
                                                                                         isOverBudget,
                                                                                     }) => {
    const clamped = Math.min(Math.max(percent, 0), 100);
    const fillColor = isOverBudget ? theme.colors.danger : theme.colors.success;

    return (
        <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clamped)}
            style={{
                position: "relative",
                height: 10,
                borderRadius: 6,
                background: TRACK_COLOR,
                overflow: "hidden",
            }}
        >
            <div
                style={{
                    height: "100%",
                    width: `${clamped}%`,
                    background: fillColor,
                    borderRadius: 6,
                    transition: "width 0.3s ease",
                }}
            />
        </div>
    );
};