import { useEffect, useRef, useState } from "react";
import { getCurrentWaterQuality, type ThresholdConfigItem } from "../services/pondApi";
import type { SensorReading } from "../types/SensorReading";
import {
    MAX_SENSOR_READINGS,
    appendTelemetryReading,
    mapTelemetryPayloadToSensorReading,
    shouldFallbackTelemetryUpdate,
    type TelemetryMetricItem,
    type TelemetryUpdatedDetail,
    type WaterQualityData,
    type WaterQualitySensorReading,
} from "./waterQualityRealtime";
import {
    getErrorMessage,
    isAbortError,
    isPondResourceRevocationError,
    isPondRevoked,
    reportRevokedPond,
} from "../services/pondAccessControl";

export {
    MAX_SENSOR_READINGS,
    appendTelemetryReading,
    mapTelemetryPayloadToSensorReading,
    shouldFallbackTelemetryUpdate,
};
export type {
    TelemetryMetricItem,
    TelemetryUpdatedDetail,
    WaterQualityData,
    WaterQualitySensorReading,
};

export const useWaterQuality = (pondId?: string) => {
    const [waterQuality, setWaterQuality] = useState<WaterQualityData<
        SensorReading,
        ThresholdConfigItem
    > | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const hasLoadedRef = useRef(false);

    useEffect(() => {
        hasLoadedRef.current = false;

        if (!pondId || isPondRevoked(pondId)) {
            setWaterQuality(null);
            setError(pondId && isPondRevoked(pondId) ? "Bạn không được phân công cho ao nuôi này!" : null);
            setLoading(false);
            return;
        }

        let cancelled = false;
        let requestVersion = 0;
        let activeController: AbortController | null = null;

        const abortCurrent = () => {
            if (activeController) {
                activeController.abort();
                activeController = null;
            }
        };

        const fetchWaterQuality = async ({ silent = false }: { silent?: boolean } = {}) => {
            if (cancelled || isPondRevoked(pondId)) return;

            const requestId = ++requestVersion;
            abortCurrent();
            const controller = new AbortController();
            activeController = controller;
            if (!silent) {
                hasLoadedRef.current = false;
            }

            try {
                if (!silent) {
                    setError(null);
                    setLoading(true);
                    // Clear data from the prior pond before the new request can resolve.
                    setWaterQuality(null);
                }

                const data = await getCurrentWaterQuality(pondId, { signal: controller.signal });

                if (!cancelled && requestId === requestVersion && !isPondRevoked(pondId)) {
                    hasLoadedRef.current = Array.isArray(data?.sensorReadings);
                    setError(null);
                    setWaterQuality(data);
                }
            } catch (err) {
                if (isAbortError(err) || controller.signal.aborted) return;
                console.error("Lỗi lấy chỉ số nước:", err);
                if (!cancelled && requestId === requestVersion) {
                    const isRevoked = isPondResourceRevocationError(err, "http");
                    const message = getErrorMessage(err, "Không thể tải dữ liệu cảm biến.");
                    hasLoadedRef.current = false;
                    setWaterQuality(null);
                    setError(message);
                    if (isRevoked) {
                        reportRevokedPond(pondId, message);
                    }
                }
            } finally {
                if (!cancelled && requestId === requestVersion) setLoading(false);
            }
        };

        void fetchWaterQuality();

        const onTelemetryUpdate = (event: Event) => {
            const detail = (event as CustomEvent<TelemetryUpdatedDetail>).detail;
            if (detail?.pondId !== pondId || isPondRevoked(pondId)) return;

            if (shouldFallbackTelemetryUpdate(hasLoadedRef.current, pondId, detail)) {
                void fetchWaterQuality({ silent: hasLoadedRef.current });
                return;
            }

            setWaterQuality((prev) => appendTelemetryReading(prev, pondId, detail.data) ?? prev);
        };

        const handlePondRevoked = (event: Event) => {
            const detail = (event as CustomEvent<{ pondId?: string; message?: string }>).detail;
            if (detail?.pondId !== pondId) return;
            hasLoadedRef.current = false;
            requestVersion += 1;
            abortCurrent();
            setWaterQuality(null);
            setLoading(false);
            setError(detail?.message || "Bạn không được phân công cho ao nuôi này!");
        };

        const handleAuthCleared = () => {
            hasLoadedRef.current = false;
            requestVersion += 1;
            abortCurrent();
            setWaterQuality(null);
            setError(null);
            setLoading(false);
        };

        window.addEventListener("telemetry-updated", onTelemetryUpdate);
        window.addEventListener("pond-access-revoked", handlePondRevoked);
        window.addEventListener("auth-cleared", handleAuthCleared);

        return () => {
            cancelled = true;
            requestVersion += 1;
            abortCurrent();
            window.removeEventListener("telemetry-updated", onTelemetryUpdate);
            window.removeEventListener("pond-access-revoked", handlePondRevoked);
            window.removeEventListener("auth-cleared", handleAuthCleared);
        };
    }, [pondId]);

    return {
        waterQuality: pondId ? waterQuality : null,
        loading: pondId ? loading : false,
        error: pondId ? error : null,
    };
};
