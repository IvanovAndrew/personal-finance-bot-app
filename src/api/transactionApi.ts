import type {
    DailyExpensesPayload, DailyExpensesResponse,
    SaveCheckResponse, SaveFnsCheckByRequisitesPayload, SaveFnsCheckFromQrPayload,
    SaveFnsCheckFromUrlPayload,
    SaveTransactionPayload,
    SaveYerevanCityCheckPayload
} from "./dto.ts";
import {apiFetch} from "./api.ts";
import {toDateOnlyString} from "../shared/lib/date/formatter.ts";
import {uint8ArrayToBase64} from "../shared/lib/converter.ts";

export const transactionApi = {

    async saveTransaction(payload: SaveTransactionPayload, signal?: AbortSignal): Promise<{ success: boolean; error?: string }> {
        return apiFetch<{ success: boolean; error?: string }>('/transaction/save', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },

    async saveYerevanCityCheck(payload: SaveYerevanCityCheckPayload, signal?: AbortSignal): Promise<SaveCheckResponse> {

        const formattedPayload = {
            barcode: payload.barcode,
            date: toDateOnlyString(payload.date),
        };

        return apiFetch<SaveCheckResponse>('/transaction/import/yerevancity', {
            method: 'POST',
            body: JSON.stringify(formattedPayload),
        }, signal);
    },

    async saveFnsCheckFromUrl(payload: SaveFnsCheckFromUrlPayload, signal?: AbortSignal): Promise<SaveCheckResponse> {
        return apiFetch<SaveCheckResponse>('/transaction/import/fns/url', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },

    async saveFnsCheckFromQr(payload: SaveFnsCheckFromQrPayload, signal?: AbortSignal): Promise<SaveCheckResponse> {
        const base64Image = uint8ArrayToBase64(payload.imageBytes);

        return apiFetch<SaveCheckResponse>('/transaction/import/fns/qr', {
            method: 'POST',
            body: JSON.stringify(base64Image),
        }, signal);
    },

    async saveFnsCheckByRequisites(payload: SaveFnsCheckByRequisitesPayload, signal?: AbortSignal): Promise<SaveCheckResponse> {
        return apiFetch<SaveCheckResponse>('/transaction/fns/requisites/save', {
            method: 'POST',
            body: JSON.stringify(payload),
        }, signal);
    },

    async getDailyExpenses(payload: DailyExpensesPayload, signal?: AbortSignal): Promise<DailyExpensesResponse> {
        const params = new URLSearchParams({ currency: payload.currency, startDate: toDateOnlyString(payload.startDate), endDate: toDateOnlyString(payload.endDate) });
        return apiFetch<DailyExpensesResponse>(`/transaction/get?${params.toString()}`, {}, signal);
    },
};