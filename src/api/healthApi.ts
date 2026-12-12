import type {HealthResponse} from "./dto.ts";
import {API_BASE_URL} from "./api.ts";

export const healthApi = {

    async check(signal?: AbortSignal): Promise<HealthResponse> {
        const response = await fetch(`${API_BASE_URL}/health`, {
            headers: {'Content-Type': 'application/json'},
            signal,
        });

        if (response.status === 200 || response.status === 503) {
            return await response.json();
        }

        throw new Error(`Health check server error: ${response.status}`);
    },
}