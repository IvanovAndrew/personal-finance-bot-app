import type {FC} from "react";
import {theme} from "../../../shared/theme/theme.ts";

const TRACK_COLOR = "rgba(255, 255, 255, 0.08)";

/* ---------- Circular progress indicator (e.g. "65% spent") ---------- */
export const SpentRing: FC<{ percent: number; isOverBudget: boolean }> = ({percent, isOverBudget}) => {
    const size = 84;
    const strokeWidth = 9;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.min(Math.max(percent, 0), 100);
    const offset = circumference - (clamped / 100) * circumference;
    const accentColor = isOverBudget ? theme.colors.danger : theme.colors.success;

    return (
        <div
            style={{
                position: "relative",
                width: size,
                height: size,
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
            }}
        >
            <svg width={size} height={size} style={{transform: "rotate(-90deg)"}}>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={TRACK_COLOR}
                    strokeWidth={strokeWidth}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    style={{transition: "stroke-dashoffset 0.3s ease"}}
                />
            </svg>
            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1.15,
                }}
            >
                <span style={{fontSize: 16, fontWeight: 700, color: theme.colors.textPrimary}}>
                    {Math.round(percent)}%
                </span>
                <span style={{fontSize: 11, color: theme.colors.textSecondary}}>spent</span>
            </div>
        </div>
    );
};