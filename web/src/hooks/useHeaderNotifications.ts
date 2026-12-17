import { useCallback, useEffect, useRef, useState } from "react";
import { getAlerts } from "../services/alertsApi";
import { getDevices } from "../services/deviceApi";
import { isAbortError } from "../services/pondAccessControl";
import { isDeviceFaultAlertPayload } from "./useTelemetryRealtime";
import type { Alerts } from "../types/Alerts";
import type { Devices } from "../types/Devices";
import type { User } from "../types/User";

export interface RealtimeAlertToast {
  id: string;
  title: string;
  pondName?: string;
  level: string;
}

const POLL_INTERVAL_MS = 30_000;

export function useHeaderNotifications(currentUser: User | null, isDropdownOpen: boolean) {
  const [alerts, setAlerts] = useState<Alerts[]>([]);
  const [maintenanceDevices, setMaintenanceDevices] = useState<Devices[]>([]);
  const [loading, setLoading] = useState(false);
  const [latestToast, setLatestToast] = useState<RealtimeAlertToast | null>(null);
  const hasValidPondsRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const userId = currentUser?.userId || currentUser?.id || "";

  const fetchNotifications = useCallback(
    async (includeMaintenanceDevices: boolean, signal?: AbortSignal) => {
      if (!userId) {
        setAlerts([]);
        setMaintenanceDevices([]);
        return;
      }

      setLoading(true);
      try {
        const alertPromise = getAlerts({ isResolved: false, limit: 50 }, { signal }).catch((err) => {
          if (isAbortError(err)) throw err;
          return null;
        });

        const devicePromise = includeMaintenanceDevices
          ? getDevices({ status: "MAINTENANCE", limit: 50 }, { signal }).catch((err) => {
              if (isAbortError(err)) throw err;
              return null;
            })
          : Promise.resolve(null);

        const [alertList, deviceList] = await Promise.all([alertPromise, devicePromise]);
        if (signal?.aborted) return;

        if (Array.isArray(alertList)) {
          setAlerts(alertList);
        }
        if (Array.isArray(deviceList)) {
          setMaintenanceDevices(deviceList);
        }
      } catch (err) {
        if (isAbortError(err)) return;
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [userId]
  );

  useEffect(() => {
    if (!userId) {
      hasValidPondsRef.current = false;
      setAlerts([]);
      setMaintenanceDevices([]);
      setLatestToast(null);
      return;
    }

    const controller = new AbortController();
    void fetchNotifications(hasValidPondsRef.current, controller.signal);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications(hasValidPondsRef.current);
      }
    }, POLL_INTERVAL_MS);

    const handlePondsValidated = (event: Event) => {
      const valid = Boolean((event as CustomEvent<{ hasValidPonds?: boolean }>).detail?.hasValidPonds);
      hasValidPondsRef.current = valid;
      if (valid) {
        void fetchNotifications(true);
      }
    };

    const handleDevicesUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === "alert-socket") return;
      void fetchNotifications(true);
    };

    const handleAlertsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ pondId?: string; alert?: Record<string, unknown> }>).detail;
      let isDeviceFault = false;
      if (detail?.alert) {
        const raw = detail.alert;
        isDeviceFault = isDeviceFaultAlertPayload(raw);
        const level = String(raw.alertLevel || raw.level || "WARNING").toUpperCase();
        const title = String(raw.title || raw.message || raw.metricName || "Cảnh báo mới từ ao nuôi");
        const nestedPond =
          typeof raw.pond === "object" && raw.pond !== null
            ? (raw.pond as Record<string, unknown>)
            : undefined;
        const pondName =
          typeof raw.pondName === "string"
            ? raw.pondName
            : typeof nestedPond?.pondName === "string"
              ? nestedPond.pondName
              : undefined;
        const toastId = String(raw.alertId || raw.id || Date.now());

        setLatestToast({ id: toastId, title, pondName, level });
        if (toastTimerRef.current) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setLatestToast(null);
        }, 6000);
      }
      void fetchNotifications(hasValidPondsRef.current || isDeviceFault);
    };

    const handleFocus = () => {
      void fetchNotifications(hasValidPondsRef.current);
    };

    window.addEventListener("ponds-validated", handlePondsValidated);
    window.addEventListener("devices-updated", handleDevicesUpdated);
    window.addEventListener("alerts-updated", handleAlertsUpdated);
    window.addEventListener("focus", handleFocus);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      window.removeEventListener("ponds-validated", handlePondsValidated);
      window.removeEventListener("devices-updated", handleDevicesUpdated);
      window.removeEventListener("alerts-updated", handleAlertsUpdated);
      window.removeEventListener("focus", handleFocus);
    };
  }, [userId, fetchNotifications]);

  useEffect(() => {
    if (isDropdownOpen && userId) {
      void fetchNotifications(true);
    }
  }, [isDropdownOpen, userId, fetchNotifications]);

  const refresh = useCallback(() => {
    void fetchNotifications(true);
  }, [fetchNotifications]);

  const dismissToast = useCallback(() => {
    setLatestToast(null);
  }, []);

  return {
    alerts,
    maintenanceDevices,
    totalCount: alerts.length + maintenanceDevices.length,
    loading,
    latestToast,
    dismissToast,
    refresh,
  };
}
