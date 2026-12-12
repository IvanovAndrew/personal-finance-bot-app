import type {CategoryResponse} from "./dto.ts";
import {apiFetch} from "./api.ts";
import {enrichCategory} from "../shared/categories/categoryIcons.ts";
import type {Currency} from "../entities/money/money.ts";
import type {Category} from "../entities/category/category.ts";

export const dictionaryApi = {

    async getCurrencies(signal?: AbortSignal): Promise<Currency[]> {
        return apiFetch<Currency[]>('/dictionary/currencies', {}, signal);
    },

    async getCategories(isOutcome: boolean, includeOutdated = false, signal?: AbortSignal): Promise<Category[]> {
        const params = new URLSearchParams({
            isOutcome: String(isOutcome),
            includeOutdated: String(includeOutdated),
        });

        const rawCategories = await apiFetch<CategoryResponse[]>(`/dictionary/categories?${params.toString()}`, {}, signal);

        return rawCategories.map(enrichCategory);
    },
}