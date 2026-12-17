import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  Check,
  Copy,
  DatabaseBackup,
  Filter,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Wifi,
  WifiOff,
  Wrench,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Title from "../../components/Title";
import { Dropdown, type DropdownOption } from "../../components/Dropdown";
import { Pagination } from "../../components/Pagination";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useTelemetryRealtime } from "../../hooks/useTelemetryRealtime";
import { getDevices, getTelemetryHistory } from "../../services/deviceApi";
import { getPonds } from "../../services/pondApi";
import type { Devices } from "../../types/Devices";
import type { Pond } from "../../types/Pond";
import { formatVietnamDateTime } from "../../utils/date";

interface TelemetryLogItem {
  id: string;
  deviceId: string;
  messageId: string;
  recordedAt: string;
  receivedVia?: "history" | "socket";
  temperature: number | null;
  ph: number | null;
  dissolvedOxygen: number | null;
  salinity: number | null;
  turbidity: number | null;
  waterLevel: number | null;
  isBuffered: boolean;
  isMaintenance: boolean;
}

type SourceFilter = "ALL" | "LIVE" | "BUFFERED";

type ChartMetricKey =
  | "dissolvedOxygen"
  | "temperature"
  | "ph"
  | "salinity"
  | "turbidity"
  | "waterLevel";

const CHART_METRICS: {
  key: ChartMetricKey;
  label: string;
  unit: string;
  decimals: number;
}[] = [
  { key: "dissolvedOxygen", label: "Oxy hòa tan (DO)", unit: "mg/L", decimals: 2 },
  { key: "temperature", label: "Nhiệt độ", unit: "°C", decimals: 1 },
  { key: "ph", label: "Độ pH", unit: "", decimals: 2 },
  { key: "salinity", label: "Độ mặn", unit: "ppt", decimals: 1 },
  { key: "turbidity", label: "Độ đục", unit: "NTU", decimals: 0 },
  { key: "waterLevel", label: "Mực nước", unit: "m", decimals: 2 },
];

const PREFERRED_DEMO_DEVICE_ID = "a0a02040-0004-4000-8000-000000000006";

const toNullableNumber = (val: unknown): number | null => {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
};

const normalizeTelemetryLog = (
  raw: any,
  receivedVia: "history" | "socket" = "history",
): TelemetryLogItem => ({
  id: String(raw?.id ?? raw?.telemetryId ?? `${raw?.deviceId ?? ""}-${raw?.recordedAt ?? ""}`),
  deviceId: String(raw?.deviceId ?? raw?.device_id ?? ""),
  messageId: String(raw?.messageId ?? raw?.message_id ?? ""),
  recordedAt: String(raw?.recordedAt ?? raw?.recorded_at ?? raw?.createdAt ?? new Date().toISOString()),
  receivedVia,
  temperature: toNullableNumber(raw?.temperature),
  ph: toNullableNumber(raw?.ph),
  dissolvedOxygen: toNullableNumber(raw?.dissolvedOxygen ?? raw?.dissolved_oxygen),
  salinity: toNullableNumber(raw?.salinity),
  turbidity: toNullableNumber(raw?.turbidity),
  waterLevel: toNullableNumber(raw?.waterLevel ?? raw?.water_level),
  isBuffered: Boolean(raw?.isBuffered ?? raw?.is_buffered ?? false),
  isMaintenance: Boolean(raw?.isMaintenance ?? raw?.is_maintenance ?? false),
});

const formatMetricValue = (val: number | null, decimals: number) => {
  if (val === null || !Number.isFinite(val)) return "—";
  return val.toFixed(decimals);
};

const formatShortTime = (iso: string) => {
  if (!iso) return "";
  const full = formatVietnamDateTime(iso, { showSeconds: true });
  const parts = full.split(" ");
  return parts[1] ?? full;
};

export default function TelemetryLogsPage() {
  useDocumentTitle("Nhật ký Telemetry & Gửi bù");

  const [searchParams] = useSearchParams();
  const initialDeviceParam = searchParams.get("deviceId") || "";
  const initialPondParam = searchParams.get("pondId") || "";

  const [devices, setDevices] = useState<Devices[]>([]);
  const [ponds, setPonds] = useState<Pond[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

  const [logs, setLogs] = useState<TelemetryLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [totalPages, setTotalPages] = useState(1);

  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredPage, setFilteredPage] = useState(1);
  const [selectedMetric, setSelectedMetric] = useState<ChartMetricKey>("dissolvedOxygen");

  const [streamEnabled, setStreamEnabled] = useState(true);
  const [socketPacketsCount, setSocketPacketsCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const streamEnabledRef = useRef(streamEnabled);
  streamEnabledRef.current = streamEnabled;
  const pageRef = useRef(page);
  pageRef.current = page;
  const pageSizeRef = useRef(pageSize);
  pageSizeRef.current = pageSize;
  const sourceFilterRef = useRef(sourceFilter);
  sourceFilterRef.current = sourceFilter;

  const pondMap = useMemo(() => {
    const map = new Map<string, Pond>();
    for (const p of ponds) {
      if (p.id) map.set(p.id, p);
      if (p.pondId) map.set(p.pondId, p);
    }
    return map;
  }, [ponds]);

  // Load device & pond metadata ONCE on mount (zero polling)
  const loadMetadata = useCallback(async () => {
    setLoadingDevices(true);
    try {
      const [deviceList, pondList] = await Promise.all([
        getDevices({ limit: 100 }),
        getPonds().catch(() => [] as Pond[]),
      ]);
      setDevices(deviceList);
      setPonds(pondList);

      setSelectedDeviceId((prev) => {
        if (prev && deviceList.some((d) => (d.id || d.deviceId) === prev)) return prev;
        if (initialDeviceParam) {
          const fromParam = deviceList.find((d) => (d.id || d.deviceId) === initialDeviceParam);
          if (fromParam) return fromParam.id || fromParam.deviceId || "";
        }
        if (initialPondParam) {
          const fromPond = deviceList.find((d) => d.pondId === initialPondParam);
          if (fromPond) return fromPond.id || fromPond.deviceId || "";
        }
        const preferred = deviceList.find((d) => (d.id || d.deviceId) === PREFERRED_DEMO_DEVICE_ID);
        if (preferred) return preferred.id || preferred.deviceId || "";
        const online = deviceList.find((d) => String(d.status).toUpperCase() === "ONLINE");
        if (online) return online.id || online.deviceId || "";
        return deviceList[0]?.id || deviceList[0]?.deviceId || "";
      });
    } catch (err: any) {
      setError(err?.message || "Không thể tải danh sách thiết bị.");
    } finally {
      setLoadingDevices(false);
    }
  }, [initialDeviceParam, initialPondParam]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  const selectedDevice = useMemo(
    () => devices.find((d) => (d.id || d.deviceId) === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  const selectedPond = useMemo(() => {
    if (!selectedDevice?.pondId) return null;
    return pondMap.get(selectedDevice.pondId) ?? null;
  }, [selectedDevice, pondMap]);

  // Fetch paginated history ONLY when device/page/pageSize/sourceFilter changes or user clicks Refresh
  const fetchLogs = useCallback(async () => {
    if (!selectedDeviceId) return;
    setLoadingLogs(true);
    setError(null);
    try {
      const res = await getTelemetryHistory(selectedDeviceId, {
        page,
        limit: pageSize,
        isBuffered: sourceFilter === "BUFFERED" ? true : sourceFilter === "LIVE" ? false : undefined,
      });
      const rawList = Array.isArray(res?.data) ? res.data : [];
      const normalized = rawList.map((item) => normalizeTelemetryLog(item, "history"));
      const totalCount = typeof res?.total === "number" ? res.total : normalized.length;

      setLogs(normalized);
      setTotal(totalCount);
      setTotalPages(Math.max(1, res?.totalPages ?? Math.ceil(totalCount / pageSize)));
      setLastSyncedAt(new Date());
    } catch (err: any) {
      setError(err?.message || "Không thể tải nhật ký dữ liệu cảm biến.");
    } finally {
      setLoadingLogs(false);
    }
  }, [selectedDeviceId, page, pageSize, sourceFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Subscribe to WebSocket room of the selected device's pond (0 HTTP requests!)
  const realtimeDeviceIds = useMemo(
    () => (selectedDeviceId ? [selectedDeviceId] : []),
    [selectedDeviceId],
  );
  useTelemetryRealtime(selectedDevice?.pondId || undefined, realtimeDeviceIds);

  // Listen for real-time `telemetry-updated` events (both LIVE and BUFFERED REPLAY)
  useEffect(() => {
    if (!selectedDeviceId) return;

    const handleTelemetryUpdate = (event: Event) => {
      if (!streamEnabledRef.current) return;
      const detail = (event as CustomEvent<{ pondId?: string; data?: any }>).detail;
      const raw = detail?.data;
      if (!raw || typeof raw !== "object") return;

      const incoming = normalizeTelemetryLog(raw, "socket");
      if (incoming.deviceId && incoming.deviceId !== selectedDeviceId) return;

      setSocketPacketsCount((c) => c + 1);
      setLastSyncedAt(new Date());

      // Mark selected device ONLINE in local state when a packet arrives
      setDevices((prev) =>
        prev.map((d) =>
          (d.id || d.deviceId) === selectedDeviceId
            ? { ...d, status: "ONLINE", lastActiveAt: new Date().toISOString() }
            : d,
        ),
      );

      // Only prepend live items when viewing page 1 and matching the active source filter
      const activeFilter = sourceFilterRef.current;
      const matchesFilter =
        activeFilter === "ALL" ||
        (activeFilter === "BUFFERED" && incoming.isBuffered) ||
        (activeFilter === "LIVE" && !incoming.isBuffered);
      if (!matchesFilter) return;

      if (pageRef.current !== 1) return;

      setLogs((prev) => {
        const exists = prev.some(
          (item) =>
            (incoming.messageId && item.messageId === incoming.messageId) ||
            (incoming.id && item.id === incoming.id),
        );
        if (exists) return prev;

        const next = [incoming, ...prev];
        // Keep chronological descending order by recordedAt so replayed timestamps slot accurately
        next.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
        return next.slice(0, pageSizeRef.current);
      });
      setTotal((t) => t + 1);
    };

    window.addEventListener("telemetry-updated", handleTelemetryUpdate);
    return () => {
      window.removeEventListener("telemetry-updated", handleTelemetryUpdate);
    };
  }, [selectedDeviceId]);

  const stats = useMemo(() => {
    let bufferedCount = 0;
    let liveCount = 0;
    for (const item of logs) {
      if (item.isBuffered) bufferedCount++;
      else liveCount++;
    }
    return {
      inPage: logs.length,
      bufferedCount,
      liveCount,
    };
  }, [logs]);

  const isSearchActive = searchQuery.trim().length > 0;

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (sourceFilter === "BUFFERED" && !item.isBuffered) return false;
      if (sourceFilter === "LIVE" && item.isBuffered) return false;
      if (q) {
        const matchMsg = item.messageId.toLowerCase().includes(q);
        const matchTime = formatVietnamDateTime(item.recordedAt).toLowerCase().includes(q);
        if (!matchMsg && !matchTime) return false;
      }
      return true;
    });
  }, [logs, sourceFilter, searchQuery]);

  useEffect(() => {
    setFilteredPage(1);
  }, [sourceFilter, searchQuery, page, pageSize, selectedDeviceId]);

  const filteredTotalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredLogs.length / pageSize)),
    [filteredLogs.length, pageSize],
  );

  const displayedLogs = useMemo(() => {
    if (!isSearchActive) return filteredLogs;
    const safePage = Math.min(filteredPage, filteredTotalPages);
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [isSearchActive, filteredLogs, filteredPage, filteredTotalPages, pageSize]);

  const activeMetricMeta = useMemo(
    () => CHART_METRICS.find((m) => m.key === selectedMetric) ?? CHART_METRICS[0],
    [selectedMetric],
  );

  // Chronological order (oldest -> newest) for line chart
  const chartData = useMemo(() => {
    return [...logs]
      .reverse()
      .map((item) => ({
        time: formatShortTime(item.recordedAt),
        fullTime: formatVietnamDateTime(item.recordedAt),
        value: item[selectedMetric],
        isBuffered: item.isBuffered,
        messageId: item.messageId,
      }));
  }, [logs, selectedMetric]);

  const handleCopyMessageId = async (msgId: string) => {
    if (!msgId) return;
    try {
      await navigator.clipboard.writeText(msgId);
      setCopiedId(msgId);
      window.setTimeout(() => setCopiedId((curr) => (curr === msgId ? null : curr)), 1500);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const deviceStatusUpper = String(selectedDevice?.status || "").toUpperCase();
  const formatDeviceStatusLabel = (status?: string | null) => {
    switch (String(status || "").toUpperCase()) {
      case "ONLINE":
        return "Đang kết nối";
      case "OFFLINE":
        return "Mất kết nối";
      case "MAINTENANCE":
        return "Bảo trì";
      default:
        return "Chưa xác định";
    }
  };

  const deviceOptions = useMemo<DropdownOption[]>(
    () =>
      devices.map((dev) => {
        const devId = dev.id || dev.deviceId || "";
        const pondName = dev.pondId ? pondMap.get(dev.pondId)?.name : null;
        const statusTag = formatDeviceStatusLabel(dev.status);
        return {
          value: devId,
          label: `[${statusTag}] ${dev.name}${pondName ? ` — ${pondName}` : ""}`,
        };
      }),
    [devices, pondMap],
  );

  return (
    <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-5 pb-10">
      <Title
        title="Nhật ký dữ liệu cảm biến & Gửi bù"
        description="Theo dõi dữ liệu đo trực tiếp và dữ liệu gửi bù tự động theo thời gian thực khi thiết bị có kết nối lại."
        pond={selectedPond}
        device={selectedDevice}
      />

      {/* Control Bar: Device Selector + WebSocket Stream Toggle + Manual Refresh */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] backdrop-blur-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <label
            htmlFor="telemetry-device-select"
            className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] shrink-0"
          >
            Thiết bị IoT
          </label>
          <div id="telemetry-device-select" className="flex-1 max-w-xl min-w-0">
            <Dropdown
              value={selectedDeviceId}
              options={deviceOptions}
              onChange={(val) => {
                setSelectedDeviceId(val);
                setPage(1);
                setSocketPacketsCount(0);
              }}
              disabled={loadingDevices || devices.length === 0}
              placeholder={devices.length === 0 ? "Không có thiết bị nào" : "Chọn thiết bị IoT..."}
              searchable
              searchPlaceholder="Tìm tên thiết bị, ao nuôi hoặc trạng thái..."
              emptyMessage="Không tìm thấy thiết bị phù hợp"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastSyncedAt && (
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              Cập nhật:{" "}
              <strong className="text-[var(--text-body)]">
                {formatShortTime(lastSyncedAt.toISOString())}
              </strong>
              {socketPacketsCount > 0 && (
                <span className="ml-1.5 text-emerald-400 font-semibold">
                  (+{socketPacketsCount} bản tin mới)
                </span>
              )}
            </span>
          )}

          <button
            type="button"
            onClick={() => setStreamEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              streamEnabled
                ? "bg-[var(--success-subtle)] border-emerald-500/40 text-[var(--success-on-subtle)]"
                : "bg-[var(--surface-sunken)] border-[var(--border-control)] text-[var(--text-body)] hover:border-[var(--brand)]"
            }`}
            title="Tự động cập nhật dữ liệu mới theo thời gian thực"
          >
            {streamEnabled ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <Pause size={13} />
                <span>Đang nhận trực tiếp</span>
              </>
            ) : (
              <>
                <Play size={13} />
                <span>Đang tạm dừng</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fetchLogs()}
            disabled={loadingLogs || !selectedDeviceId}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--brand-subtle)] text-[var(--brand-on-subtle)] hover:bg-[var(--primary-hover)] disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw size={14} className={loadingLogs ? "animate-spin" : ""} />
            <span>Tải lại dữ liệu</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Tổng bản tin lưu trữ</span>
            <Activity size={16} className="text-[var(--brand)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--text-heading)] tabular-nums">
              {total.toLocaleString("vi-VN")}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              ({stats.inPage} bản tin trang này)
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-[var(--panel-bg)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Gửi trực tiếp</span>
            <Radio size={16} className="text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--success-on-subtle)] tabular-nums">
              {stats.liveCount}
            </span>
            <span className="text-xs text-[var(--text-muted)]">Dữ liệu tức thời</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-amber-500/35 bg-[var(--panel-bg)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Gửi bù ngoại tuyến</span>
            <DatabaseBackup size={16} className="text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--warning-on-subtle)] tabular-nums">
              {stats.bufferedCount}
            </span>
            <span className="text-xs text-[var(--text-muted)]">Lưu tạm khi mất mạng</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Trạng thái thiết bị</span>
            {deviceStatusUpper === "ONLINE" ? (
              <Wifi size={16} className="text-emerald-400" />
            ) : deviceStatusUpper === "MAINTENANCE" ? (
              <Wrench size={16} className="text-amber-400" />
            ) : (
              <WifiOff size={16} className="text-rose-400" />
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                deviceStatusUpper === "ONLINE"
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : deviceStatusUpper === "MAINTENANCE"
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              {formatDeviceStatusLabel(selectedDevice?.status)}
            </span>
            <span className="text-xs text-[var(--text-muted)] truncate">
              {selectedDevice?.lastActiveAt
                ? formatShortTime(selectedDevice.lastActiveAt)
                : "Chưa có tín hiệu"}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Chart distinguishing LIVE (Teal) vs BUFFERED (Amber) points */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[var(--text-heading)] m-0">
              Biểu đồ phân biệt điểm dữ liệu Trực tiếp vs Gửi bù
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2dd4c3] inline-block" />
                Gửi trực tiếp
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#f59e0b] ring-2 ring-amber-400/40 inline-block" />
                Gửi bù từ bộ nhớ thiết bị
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CHART_METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedMetric(m.key)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  selectedMetric === m.key
                    ? "bg-[var(--brand-subtle)] border-[var(--brand)] text-[var(--brand-on-subtle)]"
                    : "bg-[var(--surface-sunken)] border-transparent text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-56 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
              Chưa có dữ liệu cảm biến để vẽ biểu đồ.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="time"
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  stroke="var(--panel-border)"
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  stroke="var(--panel-border)"
                  width={48}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const point = payload[0]?.payload as {
                      fullTime: string;
                      value: number | null;
                      isBuffered: boolean;
                      messageId: string;
                    };
                    return (
                      <div className="rounded-xl border border-[var(--panel-border-strong)] bg-[var(--surface)] px-3 py-2 shadow-lg text-xs">
                        <div className="font-semibold text-[var(--text-heading)] tabular-nums">
                          {point.fullTime}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-[var(--text-muted)]">{activeMetricMeta.label}:</span>
                          <strong className="text-[var(--text-heading)] tabular-nums">
                            {formatMetricValue(point.value, activeMetricMeta.decimals)}{" "}
                            {activeMetricMeta.unit}
                          </strong>
                        </div>
                        <div className="mt-1">
                          {point.isBuffered ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              Gửi bù
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              Gửi trực tiếp
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#2dd4c3"
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={(props: any) => {
                    const { cx, cy, payload } = props;
                    if (cx === undefined || cy === undefined) return <g key={props.key} />;
                    if (payload?.isBuffered) {
                      return (
                        <circle
                          key={props.key}
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill="#f59e0b"
                          stroke="#fef3c7"
                          strokeWidth={1.5}
                        />
                      );
                    }
                    return (
                      <circle
                        key={props.key}
                        cx={cx}
                        cy={cy}
                        r={3}
                        fill="#2dd4c3"
                        stroke="#061c24"
                        strokeWidth={1}
                      />
                    );
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Filter Toolbar + Log Table */}
      <div className="rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] overflow-hidden">
        <div className="p-4 border-b border-[var(--panel-border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] mr-1">
              <Filter size={14} />
              Loại gói tin:
            </span>
            {(
              [
                { id: "ALL", label: sourceFilter === "ALL" ? `Tất cả (${total.toLocaleString("vi-VN")})` : "Tất cả" },
                { id: "LIVE", label: sourceFilter === "LIVE" ? `Trực tiếp (${total.toLocaleString("vi-VN")})` : "Trực tiếp" },
                { id: "BUFFERED", label: sourceFilter === "BUFFERED" ? `Gửi bù (${total.toLocaleString("vi-VN")})` : "Gửi bù" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSourceFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  sourceFilter === tab.id
                    ? tab.id === "BUFFERED"
                      ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                      : tab.id === "LIVE"
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                        : "bg-[var(--brand-subtle)] border-[var(--brand)] text-[var(--brand-on-subtle)]"
                    : "bg-[var(--surface-sunken)] border-[var(--border)] text-[var(--text-body)] hover:border-[var(--brand)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo mã bản tin hoặc giờ..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-control)] bg-[var(--surface-sunken)] text-xs text-[var(--text-heading)] placeholder:text-[var(--text-subtle)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="m-4 p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[var(--panel-border)] bg-[var(--surface-sunken)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3 px-4">Thời gian đo (Giờ VN)</th>
                <th className="py-3 px-3">Nguồn gói tin</th>
                <th className="py-3 px-3 text-right">Nhiệt độ (°C)</th>
                <th className="py-3 px-3 text-right">pH</th>
                <th className="py-3 px-3 text-right">DO (mg/L)</th>
                <th className="py-3 px-3 text-right">Độ mặn (ppt)</th>
                <th className="py-3 px-3 text-right">Độ đục (NTU)</th>
                <th className="py-3 px-3 text-right">Mực nước (m)</th>
                <th className="py-3 px-4">Mã bản tin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider)] text-xs">
              {loadingLogs && logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[var(--text-muted)]">
                    Đang tải nhật ký dữ liệu cảm biến...
                  </td>
                </tr>
              ) : displayedLogs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[var(--text-muted)]">
                    {isSearchActive
                      ? `Không có bản ghi nào khớp với từ khóa "${searchQuery.trim()}" trên trang ${page}.`
                      : "Không có bản ghi nào."}
                  </td>
                </tr>
              ) : (
                displayedLogs.map((item) => (
                  <tr
                    key={`${item.id}-${item.messageId}`}
                    className={`transition-colors hover:bg-[var(--panel-highlight)] ${
                      item.isBuffered
                        ? "bg-amber-500/[0.06] border-l-4 border-l-amber-400"
                        : "border-l-4 border-l-transparent"
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-[var(--text-heading)] tabular-nums whitespace-nowrap">
                      {formatVietnamDateTime(item.recordedAt)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {item.isBuffered ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 border border-amber-500/45 text-amber-300">
                          <DatabaseBackup size={12} />
                          <span>Gửi bù</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                          <Radio size={12} />
                          <span>Gửi trực tiếp</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[var(--text-body)] tabular-nums">
                      {formatMetricValue(item.temperature, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[var(--text-body)] tabular-nums">
                      {formatMetricValue(item.ph, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[var(--text-heading)] tabular-nums">
                      {formatMetricValue(item.dissolvedOxygen, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[var(--text-body)] tabular-nums">
                      {formatMetricValue(item.salinity, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[var(--text-body)] tabular-nums">
                      {formatMetricValue(item.turbidity, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[var(--text-body)] tabular-nums">
                      {formatMetricValue(item.waterLevel, 2)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                        <span title={item.messageId} className="max-w-[180px] truncate">
                          {item.messageId || "—"}
                        </span>
                        {item.messageId && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessageId(item.messageId)}
                            className="p-1 rounded hover:bg-[var(--panel-highlight)] text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                            title="Sao chép mã bản tin"
                            aria-label="Sao chép mã bản tin"
                          >
                            {copiedId === item.messageId ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={isSearchActive ? Math.min(filteredPage, filteredTotalPages) : page}
        totalPages={isSearchActive ? filteredTotalPages : totalPages}
        pageSize={pageSize}
        totalItems={isSearchActive ? filteredLogs.length : total}
        onPageChange={(nextPage) => {
          if (isSearchActive) setFilteredPage(nextPage);
          else setPage(nextPage);
        }}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
          setFilteredPage(1);
        }}
        pageSizeOptions={[20, 30, 50, 100]}
        itemLabel="bản tin"
      />
    </div>
  );
}
