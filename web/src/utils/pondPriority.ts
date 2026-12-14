import type { Alerts } from "../types/Alerts";
import type { Devices } from "../types/Devices";
import type { Pond, PondWithDevices } from "../types/Pond";
import { getLatestDeviceConnectionTime, getPondConnectionStatus } from "./deviceConnection";

export const getPondDevicesFrom = (
  pond: Pick<Pond, "id" | "pondId" | "devices">,
  infoPond: PondWithDevices[] = [],
): Devices[] => {
  const pId = pond.id || pond.pondId;
  const matched = infoPond.find((item) => (item.id || item.pondId) === pId);
  return (matched?.devices && matched.devices.length > 0 ? matched.devices : pond.devices) ?? [];
};

export const getPondAlertScore = (
  pond: Pick<Pond, "id" | "pondId" | "status">,
  allAlerts: Alerts[] = [],
): number => {
  const pId = pond.id || pond.pondId;
  const activeAlerts = allAlerts.filter(
    (a) => a.pondId === pId && a.status?.toUpperCase() !== "RESOLVED",
  );

  let score = 0;
  const hasCritical = activeAlerts.some(
    (a) =>
      a.alertLevel === "CRITICAL" ||
      a.alertLevel === "DANGER" ||
      a.level === "CRITICAL" ||
      a.level === "DANGER",
  );
  const hasWarning = activeAlerts.some(
    (a) => a.alertLevel === "WARNING" || a.level === "WARNING",
  );
  const hasThresholdBreach = activeAlerts.some((a) => {
    const metric = (a.metricName || "").toLowerCase();
    return Boolean(metric) && metric !== "device_status";
  });

  if (hasCritical) score += 2000;
  else if (hasWarning) score += 1000;
  else if (activeAlerts.length > 0) score += 400;

  if (hasThresholdBreach) score += 300;
  score += Math.min(activeAlerts.length, 20) * 10;

  if (pond.status?.toUpperCase() !== "ACTIVE") score += 200;

  return score;
};

export const getPondTimestamp = (pond: Pick<Pond, "updatedAt" | "createdAt">): number => {
  const t = pond.updatedAt || pond.createdAt;
  return t ? new Date(t).getTime() : 0;
};

/**
 * Sorts ponds with the same priority used across Dashboard & Monitoring:
 * 1) Ponds with at least one ONLINE device (ranked by alert/breach severity, then recent connection)
 * 2) Ponds with attached OFFLINE/MAINTENANCE devices (ranked by most recently connected device)
 * 3) Ponds without attached devices (ranked by alert severity, then updated time)
 */
export const sortPondsByPriority = <T extends Pond>(
  ponds: T[],
  infoPond: PondWithDevices[] = [],
  allAlerts: Alerts[] = [],
): T[] => {
  return [...ponds].sort((a, b) => {
    const aDevices = getPondDevicesFrom(a, infoPond);
    const bDevices = getPondDevicesFrom(b, infoPond);

    const aStatus = getPondConnectionStatus(aDevices).status;
    const bStatus = getPondConnectionStatus(bDevices).status;

    const aOnlineRank = aStatus === "ONLINE" ? 2 : aDevices.length > 0 ? 1 : 0;
    const bOnlineRank = bStatus === "ONLINE" ? 2 : bDevices.length > 0 ? 1 : 0;
    if (bOnlineRank !== aOnlineRank) return bOnlineRank - aOnlineRank;

    const aConn = getLatestDeviceConnectionTime(aDevices);
    const bConn = getLatestDeviceConnectionTime(bDevices);

    if (aOnlineRank === 2) {
      const scoreDiff = getPondAlertScore(b, allAlerts) - getPondAlertScore(a, allAlerts);
      if (scoreDiff !== 0) return scoreDiff;
      if (bConn !== aConn) return bConn - aConn;
      return getPondTimestamp(b) - getPondTimestamp(a);
    }

    if (bConn !== aConn) return bConn - aConn;

    const scoreDiff = getPondAlertScore(b, allAlerts) - getPondAlertScore(a, allAlerts);
    if (scoreDiff !== 0) return scoreDiff;

    return getPondTimestamp(b) - getPondTimestamp(a);
  });
};
