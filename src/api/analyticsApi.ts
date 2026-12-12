import {toDateOnlyString} from "../shared/lib/date/formatter.ts";
import {apiFetch} from "./api.ts";
import type {
    MonthlyAnalyticsResponse,
    OverviewPayload,
    OverviewResponse,
    SpendingHistoryMonthlyPayload
} from "./dto.ts";

export const analyticsApi = {
    
    async getOverview(payload: OverviewPayload, signal?: AbortSignal): Promise<OverviewResponse> {
        const params = new URLSearchParams({ currency: payload.currency, start: toDateOnlyString(payload.monthDate) });
        return apiFetch<OverviewResponse>(`/analytics/overview?${params.toString()}`, {}, signal);
    },

    async getMonthlyAnalytics(payload: SpendingHistoryMonthlyPayload, signal?: AbortSignal): Promise<MonthlyAnalyticsResponse> {
        const params = new URLSearchParams({ currency: payload.currency, start: toDateOnlyString(payload.startMonth) });
        return apiFetch<MonthlyAnalyticsResponse>(`/analytics/history/monthly?${params.toString()}`, {}, signal);
    },
}