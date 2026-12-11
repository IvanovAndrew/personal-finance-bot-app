import { Calendar, CalendarRange, Layers, LayoutGrid, PieChart } from 'lucide-react';
import React from 'react';

import { theme } from "../../../shared/theme/theme.ts";

export type ViewMode = 'summary' | 'days' | 'months' | 'categories' | 'subcategories';

interface AnalyticsSegmentedControlProps {
    value: ViewMode;
    onChange: (mode: ViewMode) => void;
}

const TABS: { id: ViewMode; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'summary', label: 'Summary', icon: LayoutGrid },
    { id: 'days', label: 'Daily', icon: Calendar },
    { id: 'months', label: 'Monthly', icon: CalendarRange },
    { id: 'categories', label: 'Cats', icon: PieChart },
    { id: 'subcategories', label: 'Subs', icon: Layers },
];

/** One outlined pill; the active tab is a turquoise-tinted capsule with turquoise text. */
export const AnalyticsSegmentedControl: React.FC<AnalyticsSegmentedControlProps> = ({ value, onChange }) => (
    <div
        role="tablist"
        style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 2,
            padding: 4,
            boxSizing: 'border-box',
            width: '100%',
            marginBottom: 12,
            background: theme.colors.surface,
            border: `1px solid ${theme.colors.hairline}`,
            borderRadius: theme.colors.radiusPill,
        }}
    >
        {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = value === id;
            return (
                <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onChange(id)}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        padding: '9px 2px',
                        border: 'none',
                        borderRadius: theme.colors.radiusPill,
                        background: isActive ? theme.colors.primaryLight : 'transparent',
                        color: isActive ? theme.colors.primary : theme.colors.textSecondary,
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        transition: 'background-color 0.2s ease, color 0.2s ease',
                    }}
                >
                    <Icon size={13} />
                    <span>{label}</span>
                </button>
            );
        })}
    </div>
);
