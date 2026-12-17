import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, RefreshCw, Waves, AlertTriangle, Activity, ExternalLink } from "lucide-react";
import Title from "../../components/Title";
import WaterQualityGrid from "../../features/Dashboard/components/WaterQualityGrid";
import WaterQualityChart from "../../features/Dashboard/components/WaterQualityChart";
import AlertsPond from "../../features/Dashboard/components/AlertsPond";
import AIPrediction from "../../features/Dashboard/components/AIPrediction";
import PondList from "../../features/Dashboard/components/PondList";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { usePonds } from "../../hooks/usePonds";
import { usePond } from "../../hooks/usePond";
import { useWaterQuality } from "../../hooks/useWaterQuality";
import { usePondAlerts } from "../../hooks/usePondAlerts";
import { useTelemetryRealtime } from "../../hooks/useTelemetryRealtime";
import { getCurrentUser } from "../../services/authApi";
import { isPondRevoked, SELECTED_POND_STORAGE_KEY } from "../../services/pondAccessControl";
import { getPondConnectionStatus } from "../../utils/deviceConnection";
import { getPondDevicesFrom, sortPondsByPriority } from "../../utils/pondPriority";

const Dashboard = () => {
  useDocumentTitle("Tổng quan");

  const [selectedPondId, setSelectedPondId] = useState("");
  const { ponds, infoPond, hasDeviceMetadata, allAlerts, loading: pondsLoading, error: pondsError, alertsError: allAlertsError } = usePonds({
    includeDevices: true,
  });
  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.role?.toUpperCase() === "ADMIN";
  const { pond, device, devices, loading: pondLoading, error: pondError } = usePond(selectedPondId);
  const { waterQuality, loading: waterQualityLoading, error: waterQualityError } = useWaterQuality(selectedPondId);
  const { alerts, loading: alertsLoading, error: alertsError } = usePondAlerts(selectedPondId);
  const selectedPondDeviceIds = useMemo(
    () => devices.map((d) => d.deviceId || d.id).filter((id): id is string => Boolean(id)),
    [devices],
  );
  useTelemetryRealtime(selectedPondId, selectedPondDeviceIds);

  // Lọc chính xác các cảnh báo thuộc về ao nuôi đang được chọn; không fallback khi phạm vi không còn hợp lệ
  const pondAlerts = useMemo(() => {
    if (!selectedPondId || isPondRevoked(selectedPondId) || pondError || alertsError) return [];
    const isPondInScope = ponds.some((p) => (p.id || p.pondId) === selectedPondId);
    if (!pondsLoading && !isPondInScope) return [];

    const source = alerts.length > 0 ? alerts : (alertsLoading && !allAlertsError ? allAlerts : []);
    const currentPondName = pond?.name || pond?.pondName;

    return source.filter((a) => {
      const aPondId = a.pondId || (a as any).pond_id || (a as any).pond?.id || (a as any).pond?.pondId;
      if (aPondId && (aPondId === selectedPondId || (pond && (aPondId === pond.id || aPondId === pond.pondId)))) {
        return true;
      }
      if (currentPondName && a.pondName && a.pondName.trim().toLowerCase() === currentPondName.trim().toLowerCase()) {
        return true;
      }
      return false;
    });
}, [alerts, allAlerts, alertsLoading, alertsError, allAlertsError, pondError, ponds, pondsLoading, selectedPondId, pond]);

// Ưu tiên các ao đang kết nối (có ít nhất 1 thiết bị ONLINE); nếu chưa có ao nào trực tuyến thì ưu tiên ao có thiết bị kết nối gần nhất
const connectedPonds = useMemo(() => {
  if (!ponds || ponds.length === 0) return [];
  if (!hasDeviceMetadata) return ponds;

  return ponds.filter((p) => {
    const pondDevices = getPondDevicesFrom(p, infoPond);
    return getPondConnectionStatus(pondDevices).status === "ONLINE";
  });
}, [ponds, infoPond, hasDeviceMetadata]);

const hasConnectedPonds = connectedPonds.length > 0;

const eligiblePonds = useMemo(() => {
  if (!ponds || ponds.length === 0) return [];
  if (connectedPonds.length > 0) return connectedPonds;

  const pondsWithDevices = ponds.filter((p) => getPondDevicesFrom(p, infoPond).length > 0);
  return pondsWithDevices.length > 0 ? pondsWithDevices : ponds;
}, [ponds, infoPond, connectedPonds]);

const prioritizedPonds = useMemo(() => {
  if (eligiblePonds.length === 0) return [];
  return sortPondsByPriority(eligiblePonds, infoPond, allAlerts);
}, [eligiblePonds, infoPond, allAlerts]);

const dashboardPonds = useMemo(() => {
  if (prioritizedPonds.length === 0) return [];

  const top4 = prioritizedPonds.slice(0, 4);

  // Nếu người dùng đang chọn 1 ao cụ thể và ao đó không nằm trong top 4,
  // giữ ao đó ở vị trí thứ 4 để người dùng luôn thấy thẻ của ao đang hiển thị biểu đồ
  if (selectedPondId && !top4.some((p) => (p.id || p.pondId) === selectedPondId)) {
    const activePond = prioritizedPonds.find((p) => (p.id || p.pondId) === selectedPondId);
    if (activePond) {
      top4[3] = activePond;
    }
  }

  return top4;
}, [prioritizedPonds, selectedPondId]);

useEffect(() => {
  if (pondsLoading) return;

  if (prioritizedPonds.length === 0) {
    setSelectedPondId("");
    if (ponds.length === 0) {
      localStorage.removeItem(SELECTED_POND_STORAGE_KEY);
    }
    return;
  }

  const allowedPondIds = new Set(
    prioritizedPonds
      .map((p) => p.id || p.pondId)
      .filter((id): id is string => Boolean(id && !isPondRevoked(id))),
  );

  if (selectedPondId && allowedPondIds.has(selectedPondId)) return;

  const savedPondId = localStorage.getItem(SELECTED_POND_STORAGE_KEY);
  if (savedPondId && allowedPondIds.has(savedPondId)) {
    setSelectedPondId(savedPondId);
    return;
  }

  // Mặc định chọn ao ưu tiên nhất (trực tuyến vượt ngưỡng/cảnh báo, hoặc kết nối gần nhất)
  const defaultPondId = prioritizedPonds.find((p) => !isPondRevoked(p.id || p.pondId))?.id || "";
  if (defaultPondId) {
    localStorage.setItem(SELECTED_POND_STORAGE_KEY, defaultPondId);
  }
  setSelectedPondId(defaultPondId);
}, [prioritizedPonds, ponds.length, pondsLoading, selectedPondId]);

const handleSelectPond = (pondId: string) => {
  if (isPondRevoked(pondId) || !eligiblePonds.some((pond) => (pond.id || pond.pondId) === pondId)) return;
  localStorage.setItem(SELECTED_POND_STORAGE_KEY, pondId);
  setSelectedPondId(pondId);
};

if (pondsLoading) {
  return <div className="w-full p-6 text-sm text-[var(--text-muted)]">Đang tải danh sách ao nuôi...</div>;
}

if (pondsError) {
  return (
    <div className="w-full px-4 py-6 sm:px-6">
      <div className="dashboard-card mx-auto max-w-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-[var(--danger-on-subtle)]/30 bg-[var(--danger-subtle)] text-[var(--danger-on-subtle)]">
        <div className="text-sm font-medium">Không thể tải danh sách ao nuôi: {pondsError}</div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("ponds-updated"))}
          className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-[var(--danger-bg)] px-4 py-2 text-xs font-bold text-[var(--danger-fg)] hover:opacity-90 transition cursor-pointer"
        >
          <RefreshCw size={14} />
          Thử lại
        </button>
      </div>
    </div>
  );
}

if (ponds.length === 0) {
  return (
    <div className="w-full px-4 py-6 sm:px-6">
      <section className="dashboard-card mx-auto max-w-2xl p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--panel-border-strong)] bg-[var(--brand-subtle)] text-[var(--brand)]"><Waves size={28} /></div>
        <h1 className="mt-4 text-xl font-bold text-[var(--text-heading)]">{isAdmin ? "Chưa có dữ liệu trại hoặc ao nuôi" : "Chưa có ao nuôi để hiển thị"}</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text-muted)]">
          {isAdmin ? "Bạn vẫn có thể sử dụng hệ thống. Hãy kiểm tra lại danh sách trại, hoặc tạo trại và ao nuôi đầu tiên để bắt đầu theo dõi vận hành." : "Dữ liệu ao nuôi hiện chưa sẵn sàng. Vui lòng kiểm tra lại sau."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {isAdmin && <>
            <Link to="/farms" className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--text-on-accent)] hover:brightness-110"><Building2 size={16} />Quản lý trại nuôi</Link>
            <Link to="/monitoring" className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--text-body)] hover:bg-[var(--panel-highlight)]"><Waves size={16} />Thêm ao nuôi</Link>
          </>}
          <button type="button" onClick={() => window.dispatchEvent(new Event("ponds-updated"))} className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--text-body)] hover:bg-[var(--panel-highlight)]"><RefreshCw size={16} />Kiểm tra lại</button>
        </div>
      </section>
    </div>
  );
}

return (
  <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4 sm:gap-5">
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        <Title
          title="Tổng quan"
          description="Hệ thống giám sát chất lượng nước vuông nuôi tôm sử dụng IoT và AI"
          pond={pond}
          device={device}
          devices={devices}
        />
      </div>
      <Link
        to={`/telemetry-logs${selectedPondId ? `?pondId=${encodeURIComponent(selectedPondId)}${device?.deviceId || device?.id ? `&deviceId=${encodeURIComponent(device.deviceId || device.id || "")}` : ""}` : ""}`}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 self-start inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border-strong)] bg-[var(--brand-subtle)] px-3 py-2 text-xs font-semibold text-[var(--brand-on-subtle)] hover:bg-[var(--primary-hover)] transition"
        title="Mở trang Nhật ký Telemetry & Gửi bù ở tab mới (Real-time qua WebSocket)"
      >
        <Activity size={14} />
        <span>Nhật ký Telemetry</span>
        <ExternalLink size={12} className="opacity-75" />
      </Link>
    </div>
    {allAlertsError && (
      <div className="rounded-xl border border-[var(--danger-on-subtle)]/30 bg-[var(--danger-subtle)] p-3 text-sm text-[var(--danger-on-subtle)]">
        Không thể tải cảnh báo: {allAlertsError}
      </div>
    )}
    {allAlerts.some((a) => {
      const lvl = (a.alertLevel || a.level || "").toUpperCase();
      return (lvl === "DANGER" || lvl === "CRITICAL") && !a.resolvedAt;
    }) && (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--danger-on-subtle)]/40 bg-[var(--danger-subtle)] px-4 py-3 text-[var(--danger-on-subtle)]"
      >
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div className="text-sm font-semibold">
            Cảnh báo khẩn cấp: Có vuông nuôi đang vượt ngưỡng sinh học nguy hiểm. Kiểm tra ngay để tránh thiệt hại!
          </div>
        </div>
        <Link
          to="/alerts"
          className="shrink-0 inline-flex items-center justify-center rounded-lg bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--danger-fg)] hover:opacity-90 transition"
        >
          Xem cảnh báo ngay
        </Link>
      </div>
    )}
    <div>
      <WaterQualityGrid waterQuality={waterQuality} loading={waterQualityLoading || pondLoading} error={waterQualityError || pondError} />
    </div>
    {/* Khu vực nội dung chính: Grid 2 cột (>= 1280px), 1 cột (< 1280px) */}
    <div className="dashboard-main-grid grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-6 items-stretch w-full">
      {/* Cột trái (>= 1280px): Xu hướng chất lượng nước + Danh sách vuông nuôi. Khi thu nhỏ (< 1280px), dùng `contents` để đẩy Danh sách vuông nuôi xuống dưới cùng */}
      <div className="contents xl:flex xl:flex-col xl:gap-6 xl:min-w-0">
        <div className="order-1 xl:order-none min-w-0">
          <WaterQualityChart
            waterQuality={pondError || waterQualityError ? null : waterQuality}
            loading={waterQualityLoading || pondLoading}
            error={waterQualityError || pondError}
          />
        </div>
        <div className="order-3 xl:order-none min-w-0">
          <PondList
            ponds={dashboardPonds}
            totalPondsCount={eligiblePonds.length}
            hasConnectedPonds={hasConnectedPonds}
            infoPond={infoPond}
            alerts={allAlerts}
            selectedPondId={selectedPondId}
            onSelectPond={handleSelectPond}
          />
        </div>
      </div>

      {/* Cột phải: Trợ lý AI + Cảnh báo vuông nuôi */}
      <div className="dashboard-right-column order-2 xl:order-none flex flex-col gap-6 min-w-0 h-full">
        <AIPrediction
          pondId={selectedPondId}
          pond={pond}
          alerts={pondAlerts}
          className="flex-[0_0_auto]"
        />
        <AlertsPond
          alerts={pondAlerts}
          pondId={selectedPondId}
          pondName={pond?.name || pond?.pondName}
          loading={alertsLoading}
          error={alertsError}
        />
      </div>
    </div>
  </div>
);
};

export default Dashboard;
