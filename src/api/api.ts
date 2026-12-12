export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

/*const getTelegramInitData = (): string => {
    const tg = window.Telegram?.WebApp;
    if (tg?.initData) {
        return tg.initData;
    }
    // stub for testing in a browser
    return 'query_id=STUB&user=%7B%22id%22%3A12345678%2C%22first_name%22%3A%22Test%22%7D&hash=stub_hash';
};
*/

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}, signal?: AbortSignal): Promise<T> {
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

