export type MertricsStatus = "normal" | "warning" | "danger";

export interface MetricThreshold {
  normalMin: number;
  normalMax: number;
  dangerMin: number;
  dangerMax: number;
}
const CANONICAL_METRIC_MAP: Record<string, string> = {
  do: "dissolvedoxygen",
  dissolvedoxygen: "dissolvedoxygen",
  temp: "temperature",
  temperature: "temperature",
  ph: "ph",
  salinity: "salinity",
  turbidity: "turbidity",
  water_level: "waterlevel",
  waterlevel: "waterlevel",
};

export const normalizeMetricKey = (name?: string | null): string => {
  const key = (name || "").trim().toLowerCase();
  return CANONICAL_METRIC_MAP[key] || key;
};

const METRIC_NAME_VI: Record<string, string> = {
  temperature: "Nhiệt độ",
  temp: "Nhiệt độ",
  ph: "Độ pH",
  dissolvedoxygen: "Oxy hòa tan (DO)",
  dissolved_oxygen: "Oxy hòa tan (DO)",
  do: "Oxy hòa tan (DO)",
  salinity: "Độ mặn",
  turbidity: "Độ đục",
  waterlevel: "Mực nước",
  water_level: "Mực nước",
  nh3: "Khí độc NH3",
  no2: "Khí độc NO2",
  device_fault: "Sự cố thiết bị",
  devicefault: "Sự cố thiết bị",
  ai_risk: "Cảnh báo rủi ro AI",
  disease_risk: "Nguy cơ dịch bệnh (AI)",
  water_quality: "Chất lượng nước (AI)",
};

export const formatMetricNameVi = (raw?: string | null): string => {
  if (!raw) return "-";
  const normalized = raw.trim().toLowerCase();
  return METRIC_NAME_VI[normalized] || raw;
};

const METRIC_TEXT_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bdissolved[_\s]?oxygen\b/gi, "Oxy hòa tan (DO)"],
  [/\bwater[_\s]?level\b/gi, "Mực nước"],
  [/\btemperature\b/gi, "Nhiệt độ"],
  [/\bsalinity\b/gi, "Độ mặn"],
  [/\bturbidity\b/gi, "Độ đục"],
  [/\bpH\b/g, "Độ pH"],
  [/\bnh3\b/gi, "Khí độc NH3"],
  [/\bno2\b/gi, "Khí độc NO2"],
];

export const localizeMetricTextVi = (text?: string | null): string => {
  if (!text) return "";
  let result = text;
  for (const [pattern, label] of METRIC_TEXT_REPLACEMENTS) {
    result = result.replace(pattern, label);
  }
  return result.replace(/\b\d+\.\d{3,}\b/g, (numStr) => {
    const parsed = Number(numStr);
    return Number.isFinite(parsed) ? parsed.toFixed(2) : numStr;
  });
};

export interface ThresholdConfigLike {
  metricName?: string;
  parameterId?: string;
  isActive?: boolean;
  minValue?: number;
  maxValue?: number;
  normalMin?: number;
  normalMax?: number;
  dangerMin?: number;
  dangerMax?: number;
}

export const findThresholdForMetric = <
  T extends ThresholdConfigLike = ThresholdConfigLike,
>(
  thresholds: T[] | null | undefined,
  metricName?: string | null,
): T | undefined => {
  if (!Array.isArray(thresholds) || thresholds.length === 0 || !metricName) {
    return undefined;
  }
  const targetKey = normalizeMetricKey(metricName);
  const matches = thresholds.filter((item) => {
    const itemKey = normalizeMetricKey(item.metricName || item.parameterId);
    return itemKey === targetKey;
  });
  return matches.find((item) => item.isActive !== false) ?? matches[0];
};

export const getMetricStatus = (
  value: number,
  threshold?: Partial<MetricThreshold> | null,
  parameter?: string,
): MertricsStatus => {
  if (!threshold) {
    return "normal";
  }

  const normalMin = threshold.normalMin ?? (threshold as any).minValue;
  const normalMax = threshold.normalMax ?? (threshold as any).maxValue;
  if (typeof normalMin !== "number" || typeof normalMax !== "number") {
    return "normal";
  }

  const hasExplicitDanger =
    typeof threshold.dangerMin === "number" || typeof threshold.dangerMax === "number";
  if (hasExplicitDanger) {
    const dangerMin = threshold.dangerMin ?? normalMin;
    const dangerMax = threshold.dangerMax ?? normalMax;
    if (value < dangerMin || value > dangerMax) {
      return "danger";
    }
    if (value < normalMin || value > normalMax) {
      return "warning";
    }
    return "normal";
  }

  if (value >= normalMin && value <= normalMax) {
    return "normal";
  }

  const metricKey = normalizeMetricKey(parameter);
  if (metricKey === "dissolvedoxygen" && value < 3.0) {
    return "danger";
  }
  if (metricKey === "ph" && (value < 6.8 || value > 9.2)) {
    return "danger";
  }

  const boundary = value < normalMin ? normalMin : normalMax;
  const deviationPercent =
    boundary !== 0 ? Math.abs(value - boundary) / Math.abs(boundary) : 0;

  return deviationPercent >= 0.25 - 1e-9 ? "danger" : "warning";
};
