import { memo } from "react";
import { AnimatedNumber } from "./AnimatedNumber";
import { getMetricStatus, type MertricsStatus } from "../utils/metricStatus";

export interface SensorThreshold {
    normalMin?: number;
    normalMax?: number;
    dangerMin?: number;
    dangerMax?: number;
    minValue?: number;
    maxValue?: number;
}

export interface WaterParameter {
    id?: string | number;
    label: string;
    parameter?: string;
    value: number;
    unit: string;
    threshold?: SensorThreshold | null;
}

const STATUS_STYLES: Record<
    MertricsStatus,
    {
        label: string;
        cardClass: string;
        valueClass: string;
        badgeClass: string;
    }
> = {
    normal: {
        label: "Tốt",
        cardClass: "border-(--panel-border) bg-(--panel-bg) hover:border-(--accent)/50",
        valueClass: "text-(--text-primary)",
        badgeClass: "bg-[var(--success-bg)] text-[var(--success)] border border-teal-400/30",
    },
    warning: {
        label: "Cảnh báo",
        cardClass: "border-amber-400/60 bg-amber-500/10 hover:border-amber-300/80",
        valueClass: "text-[var(--warning)]",
        badgeClass: "bg-[var(--warning-bg)] text-[var(--warning)] border border-amber-400/40",
    },
    danger: {
        label: "Nguy hiểm",
        cardClass: "border-rose-500/70 bg-rose-500/12 hover:border-rose-400/90",
        valueClass: "text-[var(--critical)]",
        badgeClass: "bg-[var(--critical-bg)] text-[var(--critical)] border border-rose-500/40",
    },
};

export const SensorCard = memo(({ label, parameter, value, unit, threshold }: WaterParameter) => {
    const normalMin = threshold?.normalMin ?? threshold?.minValue;
    const normalMax = threshold?.normalMax ?? threshold?.maxValue;
    const hasThreshold = typeof normalMin === "number" && typeof normalMax === "number";
    const status = hasThreshold
        ? getMetricStatus(value, { ...threshold, normalMin, normalMax }, parameter)
        : undefined;
    const style = status ? STATUS_STYLES[status] : STATUS_STYLES.normal;

    return (
        <div className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${style.cardClass}`}>
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-(--text-muted) truncate">{label}</span>
                {status && (
                    <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${style.badgeClass}`}
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {style.label}
                    </span>
                )}
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold tabular-nums ${style.valueClass}`}>
                    <AnimatedNumber value={value} />
                </span>
                <span className="text-xs font-medium text-(--text-muted)">{unit}</span>
            </div>

            <div className="mt-2 pt-2 border-t border-white/10 text-[11px] text-(--text-muted)">
                {hasThreshold ? (
                    <>
                        Ngưỡng an toàn:{" "}
                        <span className="font-semibold text-(--text-body)">
                            {normalMin} – {normalMax}{unit ? ` ${unit}` : ""}
                        </span>
                    </>
                ) : (
                    <span>Chưa cấu hình ngưỡng</span>
                )}
            </div>
        </div>
    );
});
SensorCard.displayName = "SensorCard";