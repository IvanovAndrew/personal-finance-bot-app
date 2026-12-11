import { enrichCategory } from "../shared/categories/categoryIcons.ts";
import { toDateOnlyString } from "../shared/lib/dateformatter.ts";
import {uint8ArrayToBase64} from "../shared/lib/converter.ts";
import type {
    OverviewResponse,
    RawCategory,
    SaveCheckDto, SaveFnsCheckFromQrPayload,
    SaveFnsCheckFromUrlPayload,
    SaveTransactionPayload,
    SaveYerevanCityCheckPayload, OverviewPayload, SaveFnsCheckByRequisitesPayload, SpendingHistoryMonthlyPayload,
    MonthlyAnalyticsResponse, DailyExpensesResponse, DailyExpensesPayload, CreateExportPayload, ExportCreatedResponse,
    HealthResponse
} from "./dto.ts";
import type {Category} from "../domain/category.ts";
import type {Currency} from "../domain/money.ts";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

/*const getTelegramInitData = (): string => {
    const tg = window.Telegram?.WebApp;
    if (tg?.initData) {
        return tg.initData;
    }
    // stub for testing in a browser
    return 'query_id=STUB&user=%7B%22id%22%3A12345678%2C%22first_name%22%3A%22Test%22%7D&hash=stub_hash';
};
*/

async function apiFetch<T>(endpoint: string, options: RequestInit = {}, signal?: AbortSignal): Promise<T> {
    //const initData = getTelegramInitData();

    const headers: HeadersInit = {
        'Content-Type': 'application/json',
        //'Authorization': `tma ${initData}`,
        ...options.headers,
    };

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            signal: signal ?? options.signal,
            headers,
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`API Error [${response.status}]: ${errorText || response.statusText}`);
        }

        return response.json();
    } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') {
            console.warn(`Request to ${endpoint} was aborted.`);
            throw new Error('Request was canceled.', { cause: error });
        }
        throw error;
    }
}

export const financeApi = {
    
    async health(signal?: AbortSignal): Promise<HealthResponse> {
        const response = await fetch(`${API_BASE_URL}/health`, {
            headers: { 'Content-Type': 'application/json' },
            signal,
        });

        if (response.status === 200 || response.status === 503) {
            return await response.json();
        }

        throw new Error(`Health check server error: ${response.status}`);
    },

    async getCurrencies(signal?: AbortSignal): Promise<Currency[]> {
        return apiFetch<Currency[]>('/dictionary/currencies', {}, signal);
    },
    
    async getCategories(isOutcome: boolean, includeOutdated = false, signal?: AbortSignal): Promise<Category[]> {
        const params = new URLSearchParams({
            isOutcome: String(isOutcome),
            includeOutdated: String(includeOutdated),
        });

        const rawCategories = await apiFetch<RawCategory[]>(`/dictionary/categories?${params.toString()}`, {}, signal);
        
        return rawCategories.map(enrichCategory);
    },

    
    async saveTransaction(payload: SaveTransactionPayload, signal?: AbortSignal): Promise<{ success: boolean; error?: string }> {
        return apiFetch<{ success: boolean; error?: string }>('/transactions/save', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },
    
    async saveYerevanCityCheck(payload: SaveYerevanCityCheckPayload, signal?: AbortSignal): Promise<SaveCheckDto> {

        const formattedPayload = {
            barcode: payload.barcode,
            date: toDateOnlyString(payload.date),
        };
        
        return apiFetch<SaveCheckDto>('/transactions/import/yerevancity', {
            method: 'POST',
            body: JSON.stringify(formattedPayload),
        }, signal);
    },
    
    async saveFnsCheckFromUrl(payload: SaveFnsCheckFromUrlPayload, signal?: AbortSignal): Promise<SaveCheckDto> {
        return apiFetch<SaveCheckDto>('/transactions/import/fns/url', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },

    async saveFnsCheckFromQr(payload: SaveFnsCheckFromQrPayload, signal?: AbortSignal): Promise<SaveCheckDto> {
        const base64Image = uint8ArrayToBase64(payload.imageBytes);

        return apiFetch<SaveCheckDto>('/transactions/import/fns/qr', {
            method: 'POST',
            body: JSON.stringify(base64Image),
        }, signal);
    },

    async saveFnsCheckByRequisites(payload: SaveFnsCheckByRequisitesPayload, signal?: AbortSignal): Promise<SaveCheckDto> {
        return apiFetch<SaveCheckDto>('/transactions/fns/requisites/save', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },
    
    async getOverview(payload: OverviewPayload, signal?: AbortSignal): Promise<OverviewResponse> {
        const params = new URLSearchParams({ currency: payload.currency, start: toDateOnlyString(payload.monthDate) });
        return apiFetch<OverviewResponse>(`/analytics/overview?${params.toString()}`, {}, signal);
    },

    async getDailyExpenses(payload: DailyExpensesPayload, signal?: AbortSignal): Promise<DailyExpensesResponse> {
        const params = new URLSearchParams({ currency: payload.currency, startDate: toDateOnlyString(payload.startDate), endDate: toDateOnlyString(payload.endDate) });
        return apiFetch<DailyExpensesResponse>(`/transaction/get?${params.toString()}`, {}, signal);
    },

    async getMonthlyAnalytics(payload: SpendingHistoryMonthlyPayload, signal?: AbortSignal): Promise<MonthlyAnalyticsResponse> {
        return apiFetch<MonthlyAnalyticsResponse>(`/analytics/history/monthly?start=${toDateOnlyString(payload.startMonth)}&currency=${payload.currency}`, {}, signal);
    },

    async createExport(payload: CreateExportPayload, signal?: AbortSignal): Promise<ExportCreatedResponse> {
        return apiFetch<ExportCreatedResponse>('/export', {
            method: 'POST',
            body: JSON.stringify({
                currency: payload.currency,
                startDate: toDateOnlyString(payload.startDate),
                endDate: toDateOnlyString(payload.endDate),
                format: payload.format,
            }),
        }, signal);
    },

    getExportUrl(id: string): string {
        return `${API_BASE_URL}/export/${id}`;
    },
};