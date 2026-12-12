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

export interface FutureExpenseResponse {
    name: string;
    category: string;
    subCategory?: string | null;
    shop?: string | null;
    start: string;
    end: string;
    amount: MoneyResponse;
}

export interface MoneyResponse {
    amount: number;
    currency: string;
}

export interface BudgetResponse {
    dailyLimit: MoneyResponse;
    todayOutcome: MoneyResponse;
    remainingToday: MoneyResponse;
}

export interface ObligationsResponse {
    remaining: MoneyResponse;
    upcoming: FutureExpenseResponse[];
}

export interface OverviewPayload {
    monthDate: Date;
    currency: string;
}

export interface PeriodResponse {
    start: string; // ISO String
    end: string; // ISO String
    today: string; // ISO String
    daysRemaining: number;
}

export interface OverviewResponse {
    period: PeriodResponse;
    income: MoneyResponse;
    expenses: MoneyResponse;
    savings: MoneyResponse;
    balance: MoneyResponse;
    budget: BudgetResponse;
    obligations: ObligationsResponse;
}

export interface SpendingHistoryMonthlyPayload {
    startMonth: Date;
    currency: string;
}

export interface CategoryResponse {
    code: string;
    name: string;
    subCategories?: SubCategoryResponse[]
    isPopular: boolean;
}

export interface SubCategoryResponse {
    code: string;
    name: string;
}

export interface SubCategoryAnalyticsResponse {
    subCategory: string | null;
    total: MoneyResponse;
}

export interface CategoryAnalyticsResponse {
    category: string;
    total: MoneyResponse;
    subCategories: SubCategoryAnalyticsResponse[];
}

export interface DailyExpensesPayload {
    startDate: Date;
    endDate: Date;
    currency: string;
}

export interface SavedTransactionResponse {
    isOutcome: boolean;
    date: string; // ISO String
    category: string;
    subCategory?: string | null;
    shop?: string | null;
    description?: string | null;
    amount: MoneyResponse;
}

export interface ShopExpensesResponse {
    shop: string;
    date: string;
    total: MoneyResponse;
    positions: SavedTransactionResponse[];
}

export type DailyExpensesResponse = Record<string, ShopExpensesResponse[]>;

export interface MonthAnalyticsItemResponse {
    month: string;
    total: MoneyResponse;
    totalOutcome: MoneyResponse;
    realOutcomeTotal: MoneyResponse;
    totalIncome: MoneyResponse;
    outcomeCategories: CategoryAnalyticsResponse[];
    incomeCategories: CategoryAnalyticsResponse[];
}

export interface MonthlyAnalyticsResponse {
    months: MonthAnalyticsItemResponse[];
}

export interface SaveCheckResponse {
    success: boolean;
    error?: string;
    shopExpenses?: ShopExpensesResponse;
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

export type HealthResponse = Record<string, boolean>;