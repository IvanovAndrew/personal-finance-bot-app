import React from "react";

import { Card } from "./Card.tsx";
import {theme} from "../theme/theme.ts";

interface NoAvailableDataProps {
    text?: string;
}

export const NoAvailableData: React.FC<NoAvailableDataProps> = ({ text = "No analytics data available" }) => {
    return (
        <Card padding={20} style={{ textAlign: "center", fontSize: 14, color: theme.colors.textSecondary }}>
            {text}
        </Card>
    );
};
