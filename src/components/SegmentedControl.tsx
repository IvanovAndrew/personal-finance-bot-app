import type { CSSProperties } from "react";
import { theme } from "../App.styles.ts";

interface SegmentedControlOption<T extends string> {
    value: T;
    label: string;
}

interface SegmentedControlProps<T extends string> {
    options: SegmentedControlOption<T>[];
    selectedValue: T;
    onChange: (value: T) => void;
    variant?: Variant;
}

type Variant = "solid" | "soft";

const pillStyle = (active: boolean, variant: Variant): CSSProperties => ({
    border: "none",
    borderRadius: theme.colors.radiusPill,
    // solid: turquoise fill (the default). soft: tinted capsule, the same language as the analytics tab bar.
    background: active ? (variant === "soft" ? theme.colors.primaryLight : theme.colors.primary) : "transparent",
    color: active ? (variant === "soft" ? theme.colors.primary : theme.colors.onPrimary) : theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    transition: "background-color 0.2s ease, color 0.2s ease",
});

export const SegmentedControl = <T extends string>({
    options,
    selectedValue,
    onChange,
    variant = "solid",
}: SegmentedControlProps<T>) => {
    return (
        <div
            style={{
                display: "flex",
                padding: 4,
                gap: 4,
                background: theme.colors.surface,
                border: variant === "soft" ? `1px solid ${theme.colors.hairline}` : undefined,
                borderRadius: theme.colors.radiusPill,
            }}
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={selectedValue === option.value}
                    onClick={() => onChange(option.value)}
                    style={{ ...pillStyle(selectedValue === option.value, variant), flex: 1, padding: "10px 0" }}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
};