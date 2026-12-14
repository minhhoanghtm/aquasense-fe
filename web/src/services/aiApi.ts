import { api } from "./api";

// Verified against PredictionsController:
// GET /predictions/pond/:pondId/latest
// GET /predictions/pond/:pondId/history
// POST /predictions/pond/:pondId/trigger
// POST /predictions/trigger-active
export const AI_ENDPOINTS_AVAILABLE = true;

export interface AIPrediction {
    id: string;
    pondId: string;
    pondName?: string;
    parameterId: string;
    currentValue?: number;
    predictedValue: number;
    unit: string;
    predictionHorizon: number;
    predictionTime: string;
    confidence?: number;
    confidenceScore?: number;
    confidenceLabel?: string;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | string;
    riskLabel?: string;
    description?: string;
    model: string;
    isFallback: boolean;
    predictionSource: string;
    createdAt: string;
}

export interface RawAiPrediction {
    predictionId: string;
    pondId: string;
    predictedTime: string;
    predictedDO: number;
    predictedPH: number;
    riskScore: number;
    riskLevel: string;
    isFallback: boolean;
    predictionSource: string;
}

export interface AIRecommendation {
    id: string;
    pondId: string;
    predictionId?: string;
    parameterId?: string;
    title: string;
    content: string;
    priority: "LOW" | "MEDIUM" | "HIGH";
    status: string;
    createdAt: string;
}

export interface AnomalyItem {
    id: string;
    pondId?: string;
    title: string;
    subtitle: string;
    level?: "WARNING" | "DANGER" | "INFO";
    createdAt?: string;
}

export interface ParameterHealth {
    parameter: string;
    current: number;
    optimal: number;
}

export const getAIPredictions = async (
    pondId?: string,
    options?: { signal?: AbortSignal },
): Promise<AIPrediction[]> => {
    if (!pondId) return [];
    const raw = await api<RawAiPrediction>(
        `/predictions/pond/${pondId}/latest`,
        options?.signal ? { signal: options.signal } : undefined,
    );

    if (!raw || !raw.predictionId) return [];

    return [{
        id: raw.predictionId,
        pondId: raw.pondId,
        parameterId: "DO / pH",
        predictedValue: raw.predictedDO,
        unit: "mg/L",
        predictionHorizon: 2,
        predictionTime: raw.predictedTime,
        confidenceLabel: raw.isFallback ? "ƯỚC TÍNH HEURISTIC" : undefined,
        riskLevel: raw.riskLevel,
        riskLabel: raw.riskLevel === "LOW" ? "Rủi ro thấp" : raw.riskLevel === "MEDIUM" ? "Rủi ro trung bình" : "Rủi ro cao",
        description: `Dự báo sau 2 giờ: DO ${raw.predictedDO} mg/L, pH ${raw.predictedPH}. Điểm rủi ro: ${(raw.riskScore * 100).toFixed(0)}%.`,
        model: raw.predictionSource,
        isFallback: raw.isFallback,
        predictionSource: raw.predictionSource,
        createdAt: raw.predictedTime,
    }];
};

/**
 * Lấy lịch sử dự báo AI của ao nuôi
 * GET /predictions/pond/:pondId/history
 */
export const getPredictionHistory = async (
    pondId: string,
    limit: number = 20,
    options?: { signal?: AbortSignal },
): Promise<RawAiPrediction[]> => {
    if (!pondId) return [];

    const res = await api<RawAiPrediction[]>(
        `/predictions/pond/${pondId}/history?limit=${limit}`,
        options?.signal ? { signal: options.signal } : undefined,
    );

    if (!Array.isArray(res)) {
        throw new Error("Dữ liệu lịch sử dự báo không hợp lệ.");
    }

    return res;
};

/**
 * Kích hoạt tính toán dự báo AI ngay cho một ao nuôi
 * POST /predictions/pond/:pondId/trigger
 */
export const triggerPondPrediction = async (pondId: string): Promise<RawAiPrediction> => {
    return api<RawAiPrediction>(`/predictions/pond/${pondId}/trigger`, {
        method: "POST",
    });
};

/**
 * Kích hoạt tính toán dự báo AI cho tất cả các ao đang hoạt động
 * POST /predictions/trigger-active
 */
export const triggerActivePondsNow = async (): Promise<{ message: string }> => {
    return api<{ message: string }>("/predictions/trigger-active", {
        method: "POST",
    });
};

export interface WaterQualityForecastPoint {
    offsetHours: number;
    predictedTime: string;
    predictedDO: number;
    predictedPH: number;
    predictedTemperature: number;
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export interface WaterQualityCurrentMetrics {
    currentDO: number | null;
    currentPH: number | null;
    currentTemp: number | null;
    salinity: number | null;
    turbidity: number | null;
    recordedAt: string | null;
}

export interface WaterQualityForecastSummary {
    minDO: number;
    maxDO: number;
    avgDO: number;
    minPH: number;
    maxPH: number;
    minTemperature: number;
    maxTemperature: number;
    peakRiskScore: number;
    peakRiskOffsetHours: number;
    peakRiskTime: string;
}

export interface WaterQualityForecastResponse {
    predictionId: string;
    pondId: string;
    predictionType: string;
    generatedAt: string;
    predictedTime: string;
    horizonHours: number;
    stepHours: number;
    cached: boolean;
    isFallback: boolean;
    predictionSource: string;
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    currentMetrics: WaterQualityCurrentMetrics;
    summary: WaterQualityForecastSummary;
    series: WaterQualityForecastPoint[];
    factors: string[];
    recommendations: string[];
}

export interface DiseaseRiskItem {
    diseaseCode: string;
    diseaseName: string;
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    indicators: string[];
    recommendations: string[];
}

export interface DiseaseRiskInputSnapshot {
    currentDO: number | null;
    currentPH: number | null;
    currentTemp: number | null;
    salinity: number | null;
    turbidity: number | null;
    nh3: number | null;
    no2: number | null;
    temperatureDelta24h: number | null;
    phDelta24h: number | null;
    minDO24h: number | null;
    minTemp24h: number | null;
    maxTemp24h: number | null;
    daysOfCulture: number | null;
    shrimpSpecies: string | null;
    shrimpDensity: number | null;
}

export interface DiseaseRiskResponse {
    predictionId: string;
    pondId: string;
    predictionType: string;
    assessedAt: string;
    validUntil: string;
    cached: boolean;
    isFallback: boolean;
    predictionSource: string;
    overallRiskScore: number;
    overallRiskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    diseases: DiseaseRiskItem[];
    inputSnapshot: DiseaseRiskInputSnapshot;
    recommendations: string[];
}

/**
 * Lấy dự báo chất lượng nước đa khung giờ (12h - 24h) cho ao nuôi
 * GET /predictions/ponds/:pondId/water-quality
 */
export const getWaterQualityForecast = async (
    pondId: string,
    query?: { horizonHours?: number; stepHours?: number; refresh?: boolean },
    options?: { signal?: AbortSignal },
): Promise<WaterQualityForecastResponse> => {
    const params = new URLSearchParams();
    if (query?.horizonHours) params.append("horizonHours", String(query.horizonHours));
    if (query?.stepHours) params.append("stepHours", String(query.stepHours));
    if (query?.refresh !== undefined) params.append("refresh", String(query.refresh));

    const qs = params.toString();
    const url = qs ? `/predictions/ponds/${pondId}/water-quality?${qs}` : `/predictions/ponds/${pondId}/water-quality`;

    return api<WaterQualityForecastResponse>(url, options?.signal ? { signal: options.signal } : undefined);
};

/**
 * Đánh giá rủi ro dịch bệnh (WSSV & AHPND/EMS) cho ao nuôi
 * GET /predictions/ponds/:pondId/disease-risk
 */
export const getDiseaseRiskAssessment = async (
    pondId: string,
    query?: { refresh?: boolean },
    options?: { signal?: AbortSignal },
): Promise<DiseaseRiskResponse> => {
    const params = new URLSearchParams();
    if (query?.refresh !== undefined) params.append("refresh", String(query.refresh));

    const qs = params.toString();
    const url = qs ? `/predictions/ponds/${pondId}/disease-risk?${qs}` : `/predictions/ponds/${pondId}/disease-risk`;

    return api<DiseaseRiskResponse>(url, options?.signal ? { signal: options.signal } : undefined);
};

export const getAIRecommendations = async (pondId?: string): Promise<AIRecommendation[]> => {
    if (!AI_ENDPOINTS_AVAILABLE || !pondId) return [];
    return [];
};

export const getAnomalies = async (pondId?: string): Promise<AnomalyItem[]> => {
    if (!AI_ENDPOINTS_AVAILABLE || !pondId) return [];
    return [];
};

export const getParameterHealth = async (): Promise<ParameterHealth[]> => {
    return [];
};
