import { useEffect, useRef, useState } from "react";
import { disconnectTelemetrySocket, getTelemetrySocket, subscribeToPond } from "../services/telemetrySocket";
import { isPondRevoked } from "../services/pondAccessControl";

const extractEventPondId = (payload: unknown): string | undefined => {
  if (typeof payload !== "object" || payload === null) return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.pondId === "string" && record.pondId) return record.pondId;
  if (typeof record.pond_id === "string" && record.pond_id) return record.pond_id;
  if (typeof record.pond === "object" && record.pond !== null) {
    const pond = record.pond as Record<string, unknown>;
    if (typeof pond.pondId === "string" && pond.pondId) return pond.pondId;
    if (typeof pond.id === "string" && pond.id) return pond.id;
  }
  return undefined;
};

const extractEventDeviceId = (payload: unknown): string | undefined => {
  if (typeof payload !== "object" || payload === null) return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.deviceId === "string" && record.deviceId) return record.deviceId;
  if (typeof record.device_id === "string" && record.device_id) return record.device_id;
  return undefined;
};

export const isDeviceFaultAlertPayload = (payload: unknown): boolean => {
  if (typeof payload !== "object" || payload === null) return false;
  const record = payload as Record<string, unknown>;
  const metric = String(record.metricName ?? record.metric_name ?? "").toUpperCase();
  const message = String(record.message ?? record.title ?? "").toLowerCase();
  return (
    metric.includes("THIẾT BỊ") ||
    metric.includes("FAULT") ||
    metric.includes("BROKEN") ||
    message.includes("sự cố thiết bị") ||
    message.includes("thiết bị hỏng")
  );
};

/**
 * Maintains an authenticated Socket.IO connection across all protected routes
 * whenever the current user is active and has pond/farm access (`enabled=true`).
 * Ensures token refresh or `online` recovery reconnects the socket and delivers
 * realtime `alert:triggered` events globally across all routes and ponds.
 */
export const useTelemetrySession = (enabled: boolean) => {
  const [socketEpoch, setSocketEpoch] = useState(0);
  const wasEnabledRef = useRef(false);

  useEffect(() => {
    const handleReset = () => setSocketEpoch((epoch) => epoch + 1);
    window.addEventListener("telemetry-socket-reset", handleReset);
    return () => window.removeEventListener("telemetry-socket-reset", handleReset);
  }, []);

  useEffect(() => {
    if (!enabled) {
      if (wasEnabledRef.current) {
        wasEnabledRef.current = false;
        disconnectTelemetrySocket();
      }
      return;
    }

    wasEnabledRef.current = true;
    const socket = getTelemetrySocket();
    if (!socket) return;

    const onAlert = (alert: unknown) => {
      const alertPondId = extractEventPondId(alert);
      if (alertPondId && isPondRevoked(alertPondId)) return;
      window.dispatchEvent(new CustomEvent("alerts-updated", { detail: { pondId: alertPondId, alert } }));
      if (isDeviceFaultAlertPayload(alert)) {
        window.dispatchEvent(
          new CustomEvent("devices-updated", {
            detail: { source: "alert-socket", pondId: alertPondId, deviceId: extractEventDeviceId(alert) },
          }),
        );
      }
    };

    socket.on("alert:triggered", onAlert);
    return () => {
      socket.off("alert:triggered", onAlert);
    };
  }, [enabled, socketEpoch]);
};

/** Keeps one authenticated Socket.IO connection and authorized pond room(s). */
export const useTelemetryRealtime = (pondId?: string | string[], allowedDeviceIds?: string[]) => {
  const [socketEpoch, setSocketEpoch] = useState(0);
  const serializedPondIds = Array.isArray(pondId) ? pondId.filter(Boolean).sort().join(",") : (pondId || "");
  const serializedDeviceIds = Array.isArray(allowedDeviceIds) ? allowedDeviceIds.filter(Boolean).sort().join(",") : "";
  const allowedDeviceIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    allowedDeviceIdsRef.current = serializedDeviceIds ? new Set(serializedDeviceIds.split(",")) : null;
  }, [serializedDeviceIds]);

  useEffect(() => {
    const handleReset = () => setSocketEpoch((epoch) => epoch + 1);
    window.addEventListener("telemetry-socket-reset", handleReset);
    return () => window.removeEventListener("telemetry-socket-reset", handleReset);
  }, []);

  useEffect(() => {
    const ids = (Array.isArray(pondId) ? pondId.filter(Boolean) : (pondId ? [pondId] : []))
      .filter((id) => !isPondRevoked(id));
    if (ids.length === 0) return;
    const socket = getTelemetrySocket();
    if (!socket) return;

    const unsubByPond = new Map<string, () => void>();
    ids.forEach((id) => {
      unsubByPond.set(id, subscribeToPond(id));
    });

    const onTelemetry = (data: unknown) => {
      const explicitPondId = extractEventPondId(data);
      const dataPondId = explicitPondId ?? ids[0];
      if (!unsubByPond.has(dataPondId) || isPondRevoked(dataPondId)) return;
      if (!explicitPondId && allowedDeviceIdsRef.current) {
        const dataDeviceId = extractEventDeviceId(data);
        if (dataDeviceId && !allowedDeviceIdsRef.current.has(dataDeviceId)) return;
      }
      window.dispatchEvent(new CustomEvent("telemetry-updated", { detail: { pondId: dataPondId, data } }));
    };

    const onPondRevoked = (event: Event) => {
      const revokedPondId = (event as CustomEvent<{ pondId?: string }>).detail?.pondId;
      if (!revokedPondId) return;
      const unsub = unsubByPond.get(revokedPondId);
      if (unsub) {
        unsub();
        unsubByPond.delete(revokedPondId);
      }
    };

    socket.on("telemetry:new", onTelemetry);
    window.addEventListener("pond-access-revoked", onPondRevoked);

    return () => {
      socket.off("telemetry:new", onTelemetry);
      window.removeEventListener("pond-access-revoked", onPondRevoked);
      unsubByPond.forEach((unsub) => unsub());
      unsubByPond.clear();
    };
  }, [serializedPondIds, socketEpoch]);
};
