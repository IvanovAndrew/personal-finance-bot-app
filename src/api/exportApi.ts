import type {CreateExportPayload, ExportCreatedResponse} from "./dto.ts";
import {toDateOnlyString} from "../shared/lib/date/formatter.ts";
import {API_BASE_URL, apiFetch} from "./api.ts";

export const exportApi = {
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
}