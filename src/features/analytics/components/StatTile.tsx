import type { FC } from "react";

import { theme } from "../../../shared/theme/theme.ts";
import { Card } from "../../../shared/ui/Card.tsx";
import type {Money} from "../../../entities/money/money.ts";
import {Amount} from "../../../entities/money/Amount.tsx";

interface StatTileProps {
    label: string;
    value: Money;
    color: string;
    signed?: boolean;
}

export const StatTile: FC<StatTileProps> = ({ label, value, color, signed = true }) => (
    <Card padding="14px 16px">
        <div style={{ fontSize: 13, color: theme.colors.textSecondary }}>{label}</div>
        <div style={{ marginTop: 4 }}>
            <Amount value={value} fontSize={17} color={color} signed={signed} />
        </div>
    </Card>
);
