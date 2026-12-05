import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Cpu, RefreshCw, Waves } from "lucide-react";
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

// Chỉ hiển thị các ao đang kết nối (có ít nhất 1 thiết bị ONLINE) và ưu tiên ao vượt ngưỡng, có cảnh báo, hoặc trạng thái bất thường
const connectedPonds = useMemo(() => {
  if (!ponds || ponds.length === 0) return [];
  if (!hasDeviceMetadata) return ponds;

  return ponds.filter((p) => {
    const pId = p.id || p.pondId;
    const matched = infoPond.find((item) => (item.id || item.pondId) === pId);
    const pondDevices = (matched?.devices && matched.devices.length > 0 ? matched.devices : p.devices) ?? [];
    return getPondConnectionStatus(pondDevices).status === "ONLINE";
  });
}, [ponds, infoPond, hasDeviceMetadata]);

const connectedSorted = useMemo(() => {
  if (connectedPonds.length === 0) return [];

  const getPondAlertScore = (p: typeof connectedPonds[0]) => {
    const pId = p.id || p.pondId;
    const activeAlerts = allAlerts.filter(
      (a) => a.pondId === pId && a.status?.toUpperCase() !== "RESOLVED",
    );

    let score = 0;
    const hasCritical = activeAlerts.some(
      (a) => a.alertLevel === "CRITICAL" || a.alertLevel === "DANGER" || a.level === "CRITICAL" || a.level === "DANGER",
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

    if (p.status?.toUpperCase() !== "ACTIVE") score += 200;

    return score;
  };

  const getPondTime = (p: typeof connectedPonds[0]) => {
    const t = p.updatedAt || p.createdAt;
    return t ? new Date(t).getTime() : 0;
  };

  return [...connectedPonds].sort((a, b) => {
    const scoreDiff = getPondAlertScore(b) - getPondAlertScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    return getPondTime(b) - getPondTime(a);
  });
}, [connectedPonds, allAlerts]);

const dashboardPonds = useMemo(() => {
  if (connectedSorted.length === 0) return [];

  const top4 = connectedSorted.slice(0, 4);

  // Nếu người dùng đang chọn 1 ao kết nối cụ thể và ao đó không nằm trong top 4,
  // giữ ao đó ở vị trí thứ 4 để người dùng luôn thấy thẻ của ao đang hiển thị biểu đồ
  if (selectedPondId && !top4.some((p) => (p.id || p.pondId) === selectedPondId)) {
    const activePond = connectedSorted.find((p) => (p.id || p.pondId) === selectedPondId);
    if (activePond) {
      top4[3] = activePond;
    }
  }

  return top4;
}, [connectedSorted, selectedPondId]);

useEffect(() => {
  if (pondsLoading) return;

  if (connectedSorted.length === 0) {
    setSelectedPondId("");
    if (ponds.length === 0) {
      localStorage.removeItem(SELECTED_POND_STORAGE_KEY);
    }
    return;
  }

  const allowedPondIds = new Set(
    connectedSorted
      .map((p) => p.id || p.pondId)
      .filter((id): id is string => Boolean(id && !isPondRevoked(id))),
  );

  if (selectedPondId && allowedPondIds.has(selectedPondId)) return;

  const savedPondId = localStorage.getItem(SELECTED_POND_STORAGE_KEY);
  if (savedPondId && allowedPondIds.has(savedPondId)) {
    setSelectedPondId(savedPondId);
    return;
  }

  // Mặc định chọn ao kết nối ưu tiên nhất (vượt ngưỡng / cảnh báo / bất thường hoặc vừa cập nhật nhất)
  const defaultPondId = connectedSorted.find((p) => !isPondRevoked(p.id || p.pondId))?.id || "";
  if (defaultPondId) {
    localStorage.setItem(SELECTED_POND_STORAGE_KEY, defaultPondId);
  }
  setSelectedPondId(defaultPondId);
}, [connectedSorted, ponds.length, pondsLoading, selectedPondId]);

const handleSelectPond = (pondId: string) => {
  if (isPondRevoked(pondId) || !connectedPonds.some((pond) => (pond.id || pond.pondId) === pondId)) return;
  localStorage.setItem(SELECTED_POND_STORAGE_KEY, pondId);
  setSelectedPondId(pondId);
};

if (pondsLoading) {
  return <div className="w-full p-6 text-sm text-[var(--text-muted)]">Đang tải danh sách ao nuôi...</div>;
}

if (pondsError) {
  return <div className="w-full p-6 text-sm text-[var(--critical)]">Không thể tải danh sách ao nuôi: {pondsError}</div>;
}

if (ponds.length === 0) {
  return (
    <div className="w-full px-4 py-6 sm:px-6">
      <section className="dashboard-card mx-auto max-w-2xl p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-400/25 bg-teal-400/10 text-teal-300"><Waves size={28} /></div>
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

if (ponds.length > 0 && connectedPonds.length === 0) {
  return (
    <div className="w-full px-4 py-6 sm:px-6">
      <section className="dashboard-card mx-auto max-w-2xl p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-300"><Cpu size={28} /></div>
        <h1 className="mt-4 text-xl font-bold text-[var(--text-heading)]">Hiện chưa có vuông nuôi nào đang kết nối</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text-muted)]">
          Hệ thống đang có {ponds.length} vuông nuôi nhưng chưa có thiết bị nào trực tuyến (Đã kết nối). Trang Tổng quan chỉ hiển thị các vuông nuôi đang kết nối.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/monitoring" className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--text-on-accent)] hover:brightness-110"><Waves size={16} />Quản lý vuông nuôi</Link>
          <Link to="/devices" className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--text-body)] hover:bg-[var(--panel-highlight)]"><Cpu size={16} />Kiểm tra thiết bị</Link>
          <button type="button" onClick={() => window.dispatchEvent(new Event("ponds-updated"))} className="inline-flex items-center gap-2 rounded-xl border border-[var(--panel-border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--text-body)] hover:bg-[var(--panel-highlight)] cursor-pointer"><RefreshCw size={16} />Kiểm tra lại</button>
        </div>
      </section>
    </div>
  );
}

return (
  <div className="w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4 sm:gap-5">
    <div>
      <Title
        title="Tổng quan"
        description="Hệ thống giám sát chất lượng nước vuông nuôi tôm sử dụng IoT và AI"
        pond={pond}
        device={device}
        devices={devices}
      />
    </div>
    {allAlertsError && (
      <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-sm text-rose-200">
        Không thể tải cảnh báo: {allAlertsError}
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
            totalPondsCount={connectedPonds.length}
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
          className="flex-[1_1_auto] min-h-0 overflow-hidden"
        />
      </div>
    </div>
  </div>
);
};

export default Dashboard;
