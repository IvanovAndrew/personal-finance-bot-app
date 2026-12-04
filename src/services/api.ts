import type { Category, Currency } from '../types/finance';
import { enrichCategory } from "../utils/categoryIcons.ts";
import { toDateOnlyString } from "../utils/dateformatter.ts";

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

function uint8ArrayToBase64(bytes: Uint8Array): string {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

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

export interface SaveTransactionPayload {
    isOutcome: boolean;
    date: string; // ISO String
    category: string;
    subCategory?: string | null;
    shop?: string | null;
    description?: string | null;
    amount: number;
    currency: string;
}

export interface SaveYerevanCityCheckPayload {
    date: Date;
    barcode: string;
}

export interface SaveFnsCheckFromUrlPayload {
    url: string;
}

export interface SaveFnsCheckByRequisitesPayload {
    dateTime: string; // ISO String: "YYYY-MM-DDTHH:mm:ss"
    fiscalDocumentNumber: string;
    fiscalDocumentSign: string;
    fiscalNumber: string;
    totalPrice: number;
}

export interface DailySpendingResponse {
    date: string;
    amount: number;
    categories: { name: string; amount: number; icon: string }[];
}

export interface FutureExpense {
    name: string;
    category: string;
    subCategory?: string | null;
    shop?: string | null;
    start: string;
    end: string;
    amount: number;
    currency: string;
}

export interface SummaryResponse {
    totalIncome: number;
    totalOutcome: number;
    totalBalance: number;
    futureExpenses: FutureExpense[];
    futureExpensesTotal: number;
    realFreeMoney: number;
    startPeriod: string;
    payday: string;
    daysUntilPayday: number;
    dailyBudgetLimit: number;
    currency: string;
}

export interface SummaryPayload {
    monthDate: Date;
    currency: string;
}

export interface SpendingHistoryMonthlyPayload {
    startMonth: Date;
    currency: string;
}

export interface RawCategory {
    code: string;
    name: string;
    subCategories?: RawSubCategory[]
    isPopular: boolean;
}

export interface RawSubCategory {
    code: string;
    name: string;
}

export interface SubCategoryAnalytics {
    subCategory: string | null;
    total: number;
}

export interface CategoryAnalytics {
    category: string;
    total: number;
    subCategories: SubCategoryAnalytics[];
}

export interface DailyExpensesPayload {
    startDate: Date;
    endDate: Date;
    currency: string;
}

export interface ShopExpensesDto {
    shop: string;
    date: string;
    total: number;
    currency: string;
    expenses: SaveTransactionPayload[];
}

export type DailyExpensesResponse = Record<string, ShopExpensesDto[]>;

export interface ShopSpendingItem {
    name: string;
    amount: number;
    categories: CategoryAnalytics[];
}

export interface MonthlyAnalyticsItem {
    month: string;
    total: number;
    totalOutcome: number;
    realOutcomeTotal: number;
    totalIncome: number;
    outcomeCategories: CategoryAnalytics[];
    incomeCategories: CategoryAnalytics[];
}

export interface MonthlyAnalyticsResponse {
    currency: string;
    months: MonthlyAnalyticsItem[];
}

export interface SaveCheckDto {
    success: boolean;
    error?: string;
    shopExpenses?: ShopExpensesDto;
}

export type ExportFormat = "xlsx" | "pdf";

export interface CreateExportPayload {
    startDate: Date;
    endDate: Date;
    currency: string;
    format: ExportFormat;
}

export interface ExportLinkResponse {
    url: string | null; // null: за период нет трат
    fileName: string;
}

export interface ExportCreatedResponse {
    id: string | null; // null: за период нет трат
    fileName: string;
}

export interface SaveFnsCheckFromQrPayload {
    imageBytes: Uint8Array;
}

type HealthResponse = Record<string, boolean>;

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
        return apiFetch<Currency[]>('/currencies', {}, signal);
    },
    
    async getCategories(isOutcome: boolean, includeOutdated = false, signal?: AbortSignal): Promise<Category[]> {
        const params = new URLSearchParams({
            isOutcome: String(isOutcome),
            includeOutdated: String(includeOutdated),
        });

        const rawCategories = await apiFetch<RawCategory[]>(`/categories?${params.toString()}`, {}, signal);
        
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
        
        return apiFetch<SaveCheckDto>('/transactions/yerevancity/save', {
            method: 'POST',
            body: JSON.stringify(formattedPayload),
        }, signal);
    },
    
    async saveFnsCheckFromUrl(payload: SaveFnsCheckFromUrlPayload, signal?: AbortSignal): Promise<SaveCheckDto> {
        return apiFetch<SaveCheckDto>('/transactions/fns/url/save', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },

    async saveFnsCheckFromQr(payload: SaveFnsCheckFromQrPayload, signal?: AbortSignal): Promise<SaveCheckDto> {
        const base64Image = uint8ArrayToBase64(payload.imageBytes);

        return apiFetch<SaveCheckDto>('/transactions/fns/qr/save', {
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
    
    async getSummary(payload: SummaryPayload, signal?: AbortSignal): Promise<SummaryResponse> {
        const params = new URLSearchParams({ currency: payload.currency, start: toDateOnlyString(payload.monthDate) });
        return apiFetch<SummaryResponse>(`/analytics/summary?${params.toString()}`, {}, signal);
    },

    async getDailyExpenses(payload: DailyExpensesPayload, signal?: AbortSignal): Promise<DailyExpensesResponse> {
        const params = new URLSearchParams({ currency: payload.currency, startDate: toDateOnlyString(payload.startDate), endDate: toDateOnlyString(payload.endDate) });
        return apiFetch<DailyExpensesResponse>(`/moneytransfer/outcomes?${params.toString()}`, {}, signal);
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